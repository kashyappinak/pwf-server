import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PolicyService } from './policy.service';
import type { PolicyFile } from './types/file.types';
import {
  createPolicySchema,
  type CreatePolicyDto,
} from './dto/create-policy.dto';
import {
  updatePolicySchema,
  type UpdatePolicyDto,
} from './dto/update-policy.dto';
import { queryPolicySchema, type QueryPolicyDto } from './dto/query-policy.dto';
import type {
  SinglePolicyResponse,
  PaginatedPoliciesResponse,
} from './dto/policy-response.dto';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { prismaContextService } from '../prisma/prisma-context.service';
import { buildPaginatedApiResponse } from '../utils/pagination.util';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import { ROLES, RESOURCES, ACTIONS } from '../constants';

@Controller('policies')
@UseGuards(JwtAuthGuard)
export class PolicyController {
  constructor(private readonly policyService: PolicyService) {}

  // Check if user has super admin role
  private isSuperAdmin(user: UserPayload): boolean {
    return user.roles.includes(ROLES.SUPER_ADMIN);
  }

  // Ensure user can only access policies from their tenant
  private async ensureTenantAccess(
    user: UserPayload,
    policyId: string,
  ): Promise<void> {
    // Super admin can access all policies
    if (this.isSuperAdmin(user)) {
      return;
    }

    // Verify policy belongs to same tenant
    const policy = await this.policyService.findOne(policyId, user.tenantId);
    if (policy.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only access policies from your tenant.',
      );
    }
  }

  /**
   * Get all policies for tenant with filtering, sorting, and pagination
   * Super admin sees all policies, others see only their tenant
   */
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async findAll(
    @Query(new ZodValidationPipe(queryPolicySchema)) query: QueryPolicyDto,
    @GetUser() user: UserPayload,
  ): Promise<PaginatedPoliciesResponse> {
    // Super admin sees all policies (no tenant filter), others see only their tenant
    const tenantId = this.isSuperAdmin(user) ? undefined : user.tenantId;

    const result = await this.policyService.findAll(tenantId, query);
    const transformedData = this.policyService.transformManyToResponse(
      result.data,
    );

    return buildPaginatedApiResponse(
      transformedData,
      result.meta.total,
      result.meta.page,
      result.meta.limit,
    );
  }

  /**
   * Get policy by ID
   * Super admin can access any policy, others can only access their tenant's policies
   */
  @Get(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async findOne(
    @Param('id') id: string,
    @GetUser() user: UserPayload,
  ): Promise<SinglePolicyResponse> {
    // Ensure tenant access for non-superadmin users
    await this.ensureTenantAccess(user, id);

    // Super admin can access any policy, others are restricted to their tenant
    const tenantId = this.isSuperAdmin(user) ? undefined : user.tenantId;
    const policy = await this.policyService.findOne(id, tenantId);
    const response: SinglePolicyResponse = {
      success: true,
      data: this.policyService.transformToResponse(policy),
    };
    return response;
  }

  /**
   * Create new policy
   * Requires POLICY:CREATE permission
   * Super admin can create policies for any tenant, others can only create for their tenant
   */
  @Post()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.CREATE })
  @UseInterceptors(FileInterceptor('file'))
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createPolicySchema)) data: CreatePolicyDto,
    @UploadedFile() file: PolicyFile,
    @GetUser() user: UserPayload,
  ): Promise<SinglePolicyResponse> {
    if (!file) {
      throw new ForbiddenException('File is required');
    }

    // Non-super admins can only create policies in their tenant
    // Super admin can create for any tenant (would need tenantId in query/body if needed)
    const targetTenantId = user.tenantId;

    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      // Save file
      const fileInfo = await this.policyService.saveFile(file, targetTenantId);

      // Create policy
      const policy = await this.policyService.create(
        {
          title: data.title,
          description: data.description,
          fileName: fileInfo.fileName,
          filePath: fileInfo.filePath,
          fileSize: file.size,
          mimeType: file.mimetype,
        },
        targetTenantId,
      );

      const response: SinglePolicyResponse = {
        success: true,
        data: this.policyService.transformToResponse(policy),
      };
      return response;
    });
  }

  /**
   * Update policy
   * Requires POLICY:UPDATE permission
   * Super admin can update any policy, others can only update their tenant's policies
   */
  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.UPDATE })
  @UseInterceptors(FileInterceptor('file'))
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePolicySchema)) data: UpdatePolicyDto,
    @UploadedFile() file: PolicyFile | undefined,
    @GetUser() user: UserPayload,
  ): Promise<SinglePolicyResponse> {
    // Ensure tenant access for non-superadmin users
    await this.ensureTenantAccess(user, id);

    return await prismaContextService.runWithUser(user.id, async () => {
      // Super admin can update any policy, others are restricted to their tenant
      const tenantId = this.isSuperAdmin(user) ? undefined : user.tenantId;
      const policy = await this.policyService.update(id, data, tenantId, file);

      const response: SinglePolicyResponse = {
        success: true,
        data: this.policyService.transformToResponse(policy),
      };
      return response;
    });
  }

  /**
   * Delete policy
   * Requires POLICY:DELETE permission
   * Super admin can delete any policy, others can only delete their tenant's policies
   */
  @Delete(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.DELETE })
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id') id: string,
    @GetUser() user: UserPayload,
  ): Promise<SinglePolicyResponse> {
    // Ensure tenant access for non-superadmin users
    await this.ensureTenantAccess(user, id);

    return await prismaContextService.runWithUser(user.id, async () => {
      // Super admin can delete any policy, others are restricted to their tenant
      const tenantId = this.isSuperAdmin(user) ? undefined : user.tenantId;
      const policy = await this.policyService.remove(id, tenantId, user.id);

      const response: SinglePolicyResponse = {
        success: true,
        data: this.policyService.transformToResponse(policy),
      };
      return response;
    });
  }
}
