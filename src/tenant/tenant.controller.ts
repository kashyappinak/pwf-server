/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ParseUUIDPipe,
  UseGuards,
  ForbiddenException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { TenantService } from './tenant.service';
import {
  createTenantSchema,
  type CreateTenantDto,
} from './dto/create-tenant.dto';
import {
  updateTenantSchema,
  type UpdateTenantDto,
} from './dto/update-tenant.dto';
import {
  softDeleteTenantSchema,
  type SoftDeleteTenantDto,
} from './dto/soft-delete-tenant.dto';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ROLES } from '../constants';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { prismaContextService } from '../prisma/prisma-context.service';

@Controller('tenants')
@UseGuards(JwtAuthGuard)
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  // Check if user has super admin role
  private isSuperAdmin(user: UserPayload): boolean {
    return user.roles.includes(ROLES.SUPER_ADMIN);
  }

  /**
   * Get all tenants
   */
  @Get()
  @UseGuards(RolesGuard)
  @Roles(ROLES.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  findAll() {
    return this.tenantService.findAll();
  }

  /**
   * Get tenant by ID
   * Any authenticated user can read their own tenant name using their tenantId
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @GetUser() user: UserPayload,
  ) {
    // Super admin can access any tenant
    if (this.isSuperAdmin(user)) {
      return await this.tenantService.findOne(id);
    }

    // Regular users can only access their own tenant (using their tenantId)
    if (id !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only access your own tenant.',
      );
    }

    return await this.tenantService.findOne(id);
  }

  /**
   * Create new tenant
   */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(ROLES.SUPER_ADMIN)
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createTenantSchema)) data: CreateTenantDto,
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.tenantService.create(data);
    });
  }

  /**
   * Update tenant
   */
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(ROLES.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTenantSchema)) data: UpdateTenantDto,
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.tenantService.update(id, data);
    });
  }

  /**
   * Soft delete tenant (sets isDelete: true)
   */
  @Patch(':id/delete')
  @UseGuards(RolesGuard)
  @Roles(ROLES.SUPER_ADMIN)
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(softDeleteTenantSchema))
    data: SoftDeleteTenantDto = { isDelete: true },
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.tenantService.remove(
        id,
        data || { isDelete: true },
        user.id,
      );
    });
  }
}
