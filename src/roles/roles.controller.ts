import {
  Controller,
  ForbiddenException,
  NotFoundException,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { ACTIONS, RESOURCES, ROLES } from '../constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import {
  assignPermissionsSchema,
  type AssignPermissionsDto,
} from './dto/assign-permissions.dto';
import { createRoleSchema, type CreateRoleDto } from './dto/create-role.dto';
import { updateRoleSchema, type UpdateRoleDto } from './dto/update-role.dto';
import {
  softDeleteRoleSchema,
  type SoftDeleteRoleDto,
} from './dto/soft-delete-role.dto';
import { prismaContextService } from '../prisma/prisma-context.service';

@Controller('roles')
@UseGuards(JwtAuthGuard)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  // Get all roles with tenant filtering
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  async findAll(@GetUser() user: UserPayload) {
    // Super admin sees all roles, others see only their tenant's roles
    const tenantId = user.roles.includes(ROLES.SUPER_ADMIN)
      ? undefined
      : user.tenantId;
    return this.rolesService.findAll(tenantId);
  }

  // Get all system roles for super admin to manage default permissions
  // System role permissions are automatically applied to newly created tenants
  @Get('system')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async getSystemRoles(@GetUser() _user: UserPayload) {
    const roles = await this.rolesService.getSystemRoles();
    return {
      success: true,
      data: roles,
    };
  }

  // Get a system role by ID
  @Get('system/:id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async getSystemRoleById(
    @Param('id') id: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    @GetUser() _user: UserPayload,
  ) {
    const role = await this.rolesService.getSystemRoleById(id);
    return {
      success: true,
      data: role,
    };
  }

  // Get default permissions for a system role by ID
  @Get('system/:id/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async getSystemRolePermissions(
    @Param('id') id: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    @GetUser() _user: UserPayload,
  ) {
    const result = await this.rolesService.getSystemRolePermissionsById(id);
    return {
      success: true,
      data: result,
    };
  }

  // Set default permissions for a system role by ID
  // These permissions will be automatically applied to newly created tenants
  // Only super admin can
  //  system role permissions
  @Put('system/:id/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.UPDATE })
  @HttpCode(HttpStatus.OK)
  async setSystemRolePermissions(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignPermissionsSchema))
    data: AssignPermissionsDto,
    @GetUser() user: UserPayload,
  ) {
    const result = await this.rolesService.setSystemRolePermissionsById(
      id,
      data.permissionIds,
      user,
    );
    return {
      success: true,
      message:
        'System role permissions updated successfully. These permissions will be automatically applied to newly created tenants.',
      data: result,
    };
  }

  // Get roles by tenant ID with tenant isolation
  @Get('tenant/:tenantId')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  async findByTenant(
    @Param('tenantId') tenantId: string,
    @GetUser() user: UserPayload,
  ) {
    // Enforce tenant isolation for non-super admins
    if (!user.roles.includes(ROLES.SUPER_ADMIN) && tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only access roles from your tenant.',
      );
    }
    return this.rolesService.findByTenant(tenantId);
  }

  // Get default permissions for a role stored in super admin tenant
  @Get('default/:roleName/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async getDefaultRolePermissions(
    @Param('roleName') roleName: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    @GetUser() _user: UserPayload,
  ) {
    const result = await this.rolesService.getDefaultRolePermissions(roleName);
    return {
      success: true,
      data: result,
    };
  }

  // Set default permissions for a role that apply to all tenants
  @Put('default/:roleName/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.UPDATE })
  @HttpCode(HttpStatus.OK)
  async setDefaultRolePermissions(
    @Param('roleName') roleName: string,
    @Body(new ZodValidationPipe(assignPermissionsSchema))
    data: AssignPermissionsDto,
    @GetUser() user: UserPayload,
  ) {
    const result = await this.rolesService.setDefaultRolePermissions(
      roleName,
      data.permissionIds,
      user,
    );
    return {
      success: true,
      message: 'Default permissions set successfully',
      data: result,
    };
  }

  // Create new custom role for a specific tenant
  @Post()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'create' })
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createRoleSchema)) data: CreateRoleDto,
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const role = await this.rolesService.create(data, user);
      return {
        success: true,
        message: 'Role created successfully',
        data: role,
      };
    });
  }

  // Get single role by ID
  @Get(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async findOne(@Param('id') id: string, @GetUser() user: UserPayload) {
    const role = await this.rolesService.findOne(id);

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Enforce tenant isolation for non-super admins
    if (
      !user.roles.includes(ROLES.SUPER_ADMIN) &&
      role.tenantId !== user.tenantId
    ) {
      throw new ForbiddenException(
        'Access denied. You can only view roles from your tenant.',
      );
    }

    return {
      success: true,
      data: role,
    };
  }

  // Update role name and description
  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'update' })
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateRoleSchema)) data: UpdateRoleDto,
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const role = await this.rolesService.update(id, data, user);
      return {
        success: true,
        message: 'Role updated successfully',
        data: role,
      };
    });
  }

  // Soft delete role (sets isDelete: true)
  @Patch(':id/delete')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'delete' })
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(softDeleteRoleSchema))
    data: SoftDeleteRoleDto,
    @GetUser() user: UserPayload,
  ) {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const role = await this.rolesService.remove(id, data, user);
      return {
        success: true,
        message: 'Role deleted successfully',
        data: role,
      };
    });
  }

  // Get role permissions including tenant-specific and default permissions
  @Get(':roleId/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async getRolePermissions(@Param('roleId') roleId: string) {
    console.log(roleId, 'roleId from controller');
    const permissions = await this.rolesService.getRolePermissions(roleId);

    console.log(permissions, 'permissions from controller');
    return {
      success: true,
      data: permissions,
    };
  }

  // Get available permissions for a role
  @Get(':roleId/permissions/available')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: 'role', action: 'read' })
  @HttpCode(HttpStatus.OK)
  async getAvailablePermissions(
    @Param('roleId') roleId: string,
    @GetUser() user: UserPayload,
  ) {
    const permissions = await this.rolesService.getAvailablePermissionsForRole(
      roleId,
      user,
    );
    return {
      success: true,
      data: permissions,
    };
  }

  // Assign permissions to a role
  @Put(':roleId/permissions')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.UPDATE })
  @HttpCode(HttpStatus.OK)
  async assignPermissions(
    @Param('roleId') roleId: string,
    @Body(new ZodValidationPipe(assignPermissionsSchema))
    data: AssignPermissionsDto,
    @GetUser() user: UserPayload,
  ) {
    const result = await this.rolesService.assignPermissionsToRole(
      roleId,
      data.permissionIds,
      user,
    );
    return {
      success: true,
      message: 'Permissions assigned successfully',
      data: result,
    };
  }
}
