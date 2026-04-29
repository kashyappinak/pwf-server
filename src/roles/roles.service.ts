/* eslint-disable @typescript-eslint/no-redundant-type-constituents */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UserPayload } from '../interfaces';
import { ROLES } from '../constants';
import { prismaContextService } from '../prisma/prisma-context.service';
import type { SoftDeleteRoleDto } from './dto/soft-delete-role.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  // Get super admin tenant ID used as default template tenant
  private async getSuperAdminTenantId(): Promise<string> {
    const email =
      process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';
    const tenant = await this.prisma.tenant.findUnique({
      where: { email },
    });
    if (!tenant) {
      throw new NotFoundException('Super admin tenant not found');
    }
    return tenant.id;
  }

  // Get or create role in super admin tenant for storing default permissions
  private async getOrCreateSuperAdminTenantRole(
    roleName: string,
  ): Promise<string> {
    const superAdminTenantId = await this.getSuperAdminTenantId();

    // Find system role with tenantId null
    const systemRole = await this.prisma.role.findFirst({
      where: {
        name: roleName,
        tenantId: null,
        isSystem: true,
      },
    });

    if (!systemRole) {
      throw new NotFoundException(`System role ${roleName} not found`);
    }

    // Find or create corresponding role in super admin tenant
    let tenantRole = await this.prisma.role.findFirst({
      where: {
        name: roleName,
        tenantId: superAdminTenantId,
      },
    });

    if (!tenantRole) {
      tenantRole = await this.prisma.role.create({
        data: {
          name: roleName,
          tenantId: superAdminTenantId,
          isSystem: false,
          description: systemRole.description,
        },
      });
    }

    return tenantRole.id;
  }

  findAll(tenantId?: string) {
    const where: Prisma.RoleWhereInput = tenantId
      ? { tenantId, isDelete: false }
      : { isDelete: false };
    return this.prisma.role.findMany({
      where,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });
  }

  findOne(id: string) {
    return this.prisma.role.findFirst({
      where: {
        id,
        isDelete: false,
      },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  findByTenant(tenantId: string) {
    return this.prisma.role.findMany({
      where: {
        tenantId,
        isDelete: false,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });
  }

  // Create new custom role for a specific tenant
  async create(
    data: { tenantId: string; name: string; description?: string | null },
    user: UserPayload,
  ) {
    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: data.tenantId },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Enforce tenant isolation for non-super admins
    const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
    if (!isSuperAdmin && data.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only create roles in your tenant.',
      );
    }

    // Check for unique constraint - role name must be unique within tenant
    const existingRole = await this.prisma.role.findFirst({
      where: {
        name: data.name.trim(),
        tenantId: data.tenantId,
      },
    });

    if (existingRole) {
      throw new ForbiddenException(
        `A role with the name "${data.name}" already exists in this tenant.`,
      );
    }

    const currentUserId = prismaContextService.getUserId();

    // Create the role - always set isSystem to false for custom roles
    return this.prisma.role.create({
      data: {
        tenantId: data.tenantId,
        name: data.name.trim(),
        description: data.description?.trim() || null,
        isSystem: false,
        ...(currentUserId && { createdBy: currentUserId }),
      },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });
  }

  // Update role name and description
  async update(
    id: string,
    data: { name?: string; description?: string | null },
    user: UserPayload,
  ) {
    const role = await this.prisma.role.findUnique({
      where: { id },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Prevent updating system roles (global roles)
    if (role.tenantId === null) {
      throw new ForbiddenException('Cannot update system roles');
    }

    // Enforce tenant isolation for non-super admins
    const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
    if (!isSuperAdmin && role.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only update roles in your tenant.',
      );
    }

    // Check for unique constraint if name is being updated
    if (data.name && data.name !== role.name) {
      const existingRole = await this.prisma.role.findFirst({
        where: {
          name: data.name,
          tenantId: role.tenantId,
          id: { not: id },
        },
      });

      if (existingRole) {
        throw new ForbiddenException(
          `A role with the name "${data.name}" already exists in this tenant.`,
        );
      }
    }

    const currentUserId = prismaContextService.getUserId();

    // Update role
    return this.prisma.role.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(currentUserId && { updatedBy: currentUserId }),
      },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });
  }

  // Soft delete a role
  async remove(id: string, data: SoftDeleteRoleDto, user: UserPayload) {
    // Verify role exists and is not deleted
    const role = await this.prisma.role.findFirst({
      where: {
        id,
        isDelete: false,
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Prevent deletion of system roles (global roles)
    if (role.tenantId === null) {
      throw new ForbiddenException('Cannot delete system roles');
    }

    // Enforce tenant isolation for non-super admins
    const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
    if (!isSuperAdmin && role.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only delete roles in your tenant.',
      );
    }

    // Check if role is assigned to any users
    const userRoleCount = await this.prisma.userRole.count({
      where: { roleId: id },
    });

    if (userRoleCount > 0) {
      throw new ForbiddenException(
        `Cannot delete role. It is currently assigned to ${userRoleCount} user(s). Please remove the role from all users before deleting.`,
      );
    }

    const deletedAt = data.deletedAt ? new Date(data.deletedAt) : new Date();

    return this.prisma.$transaction(async (tx) => {
      try {
        const updatedRole = await tx.role.update({
          where: {
            id,
            isDelete: false,
          },
          data: {
            isDelete: true,
            deletedAt,
            deletedBy: user.id,
            updatedAt: new Date(),
          },
        });

        return {
          id: updatedRole.id,
          name: updatedRole.name,
          description: updatedRole.description,
          isSystem: updatedRole.isSystem,
          tenantId: updatedRole.tenantId,
        };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new BadRequestException(
            'Failed to soft delete role - role may already be deleted',
          );
        }
        throw error;
      }
    });
  }

  // Get effective permissions for a role including tenant-specific and default permissions
  async getRolePermissions(roleId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: {
          include: {
            permission: {
              select: {
                id: true,
                name: true,
                resource: true,
                action: true,
                description: true,
                tenantId: true,
              },
            },
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Extract tenant-specific permissions
    const tenantSpecificPermissions = role.rolePermissions.map(
      (rp) => rp.permission,
    );
    const permissionMap = new Map<
      string,
      (typeof role.rolePermissions)[0]['permission'] & { isSystem?: boolean }
    >();

    // Mark tenant-specific permissions as non-default
    tenantSpecificPermissions.forEach((perm) => {
      permissionMap.set(`${perm.resource}:${perm.action}`, {
        ...perm,
        isSystem: false,
      });
    });

    // Only merge default permissions if isSystem is true
    // If isSystem is false, only show permissions that are assigned to the role
    if (role.isSystem && role.tenantId) {
      const superAdminTenantId = await this.getSuperAdminTenantId();
      if (role.tenantId !== superAdminTenantId) {
        const defaultPerms = await this.getDefaultRolePermissions(role.name);
        defaultPerms.permissions.forEach((perm) => {
          const key = `${perm.resource}:${perm.action}`;
          // Tenant-specific permissions override defaults
          if (!permissionMap.has(key)) {
            permissionMap.set(key, {
              ...perm,
              isSystem: true,
            });
          }
        });
      }
    }

    return {
      role: {
        id: role.id,
        name: role.name,
        description: role.description,
        isSystem: role.isSystem,
        tenantId: role.tenantId,
      },
      permissions: Array.from(permissionMap.values()),
      tenantSpecificPermissions,
    };
  }

  // Get available permissions that can be assigned to a role based on user access
  // Note: TENANT_ADMIN and ADMIN have the same access - both can see and assign
  // global and tenant-specific permissions for roles within their tenant.
  async getAvailablePermissionsForRole(
    roleId: string,
    user: UserPayload,
  ): Promise<
    Array<{
      id: string;
      name: string;
      resource: string;
      action: string;
      description: string | null;
      tenantId: string | null;
    }>
  > {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Super admin can access all permissions
    if (user.roles.includes(ROLES.SUPER_ADMIN)) {
      return this.prisma.permission.findMany({
        orderBy: [{ resource: 'asc' }, { action: 'asc' }],
      });
    }

    // System roles only accept global permissions
    if (role.tenantId === null) {
      return this.prisma.permission.findMany({
        where: { tenantId: null },
        orderBy: [{ resource: 'asc' }, { action: 'asc' }],
      });
    }

    // Verify tenant admin and admin can only manage roles in their tenant (same access)
    if (role.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only manage permissions for roles in your tenant.',
      );
    }

    // Tenant roles can use global and tenant-specific permissions
    return this.prisma.permission.findMany({
      where: {
        OR: [{ tenantId: null }, { tenantId: user.tenantId }],
      },
      orderBy: [{ resource: 'asc' }, { action: 'asc' }],
    });
  }

  // Get all system roles for super admin to manage default permissions
  getSystemRoles() {
    return this.prisma.role.findMany({
      where: {
        tenantId: null,
        isSystem: true,
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });
  }

  // Get a system role by ID
  async getSystemRoleById(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        isSystem: true,
        tenantId: true,
      },
    });

    if (!role) {
      throw new NotFoundException('System role not found');
    }

    // Verify it's a system role
    if (role.tenantId !== null || !role.isSystem) {
      throw new NotFoundException('System role not found');
    }

    return role;
  }

  // Get default permissions for a system role by ID
  async getSystemRolePermissionsById(roleId: string) {
    const role = await this.getSystemRoleById(roleId);
    return this.getDefaultRolePermissions(role.name);
  }

  // Set default permissions for a system role by ID
  async setSystemRolePermissionsById(
    roleId: string,
    permissionIds: string[],
    user: UserPayload,
  ) {
    const role = await this.getSystemRoleById(roleId);
    return this.setDefaultRolePermissions(role.name, permissionIds, user);
  }

  // Get default permissions for a role stored in super admin tenant
  // First checks system role, then falls back to super admin tenant role
  async getDefaultRolePermissions(roleName: string) {
    // First, try to get permissions from the system role (tenantId is null, isSystem is true)
    const systemRole = await this.prisma.role.findFirst({
      where: {
        name: roleName,
        tenantId: null,
        isSystem: true,
      },
      include: {
        rolePermissions: {
          include: {
            permission: {
              select: {
                id: true,
                name: true,
                resource: true,
                action: true,
                description: true,
                tenantId: true,
              },
            },
          },
        },
      },
    });

    // If system role exists and has permissions, return them
    if (systemRole && systemRole.rolePermissions.length > 0) {
      return {
        role: {
          name: systemRole.name,
          description: systemRole.description,
        },
        permissions: systemRole.rolePermissions.map((rp) => rp.permission),
      };
    }

    // Fall back to super admin tenant role for backward compatibility
    let superAdminTenantId: string | null = null;
    try {
      superAdminTenantId = await this.getSuperAdminTenantId();
    } catch {
      // If super admin tenant doesn't exist, return empty permissions
      return {
        role: {
          name: roleName,
          description: systemRole?.description || null,
        },
        permissions: [],
      };
    }

    if (!superAdminTenantId) {
      return {
        role: {
          name: roleName,
          description: systemRole?.description || null,
        },
        permissions: [],
      };
    }

    // Find role in super admin tenant that stores default permissions
    const tenantRole = await this.prisma.role.findFirst({
      where: {
        name: roleName,
        tenantId: superAdminTenantId,
      },
      include: {
        rolePermissions: {
          include: {
            permission: {
              select: {
                id: true,
                name: true,
                resource: true,
                action: true,
                description: true,
                tenantId: true,
              },
            },
          },
        },
      },
    });

    // Return permissions from tenant role if found, otherwise return empty
    if (tenantRole && tenantRole.rolePermissions.length > 0) {
      return {
        role: {
          name: tenantRole.name,
          description: tenantRole.description,
        },
        permissions: tenantRole.rolePermissions.map((rp) => rp.permission),
      };
    }

    // Return empty if no permissions found
    return {
      role: {
        name: roleName,
        description: systemRole?.description || tenantRole?.description || null,
      },
      permissions: [],
    };
  }

  // Set default permissions for a role in super admin tenant that apply to all tenants
  async setDefaultRolePermissions(
    roleName: string,
    permissionIds: string[],
    user: UserPayload,
  ) {
    if (!user.roles.includes(ROLES.SUPER_ADMIN)) {
      throw new ForbiddenException(
        'Only super admin can set default role permissions',
      );
    }

    // Only global permissions can be set as defaults
    const permissions = await this.prisma.permission.findMany({
      where: {
        id: { in: permissionIds },
        tenantId: null,
      },
    });

    if (permissions.length !== permissionIds.length) {
      throw new NotFoundException(
        'One or more permissions not found or not global',
      );
    }

    // Find the system role directly (tenantId is null, isSystem is true)
    const systemRole = await this.prisma.role.findFirst({
      where: {
        name: roleName,
        tenantId: null,
        isSystem: true,
      },
    });

    if (!systemRole) {
      throw new NotFoundException(`System role ${roleName} not found`);
    }

    const superAdminTenantId = await this.getSuperAdminTenantId();
    const currentUserId = prismaContextService.getUserId();

    // Use transaction to ensure atomic permission updates
    const result = await this.prisma.$transaction(async (tx) => {
      // Clear existing permissions for the system role
      // RolePermission requires a tenantId, so we use super admin tenant ID
      await tx.rolePermission.deleteMany({
        where: {
          roleId: systemRole.id,
        },
      });

      // Create new permissions for the system role
      // RolePermission requires tenantId, so we use super admin tenant ID for system role permissions
      if (permissionIds.length > 0) {
        // Use individual creates to ensure all permissions are created
        // and to get better error messages if something fails
        for (const permissionId of permissionIds) {
          await tx.rolePermission.create({
            data: {
              roleId: systemRole.id,
              permissionId,
              tenantId: superAdminTenantId,
              ...(currentUserId && { createdBy: currentUserId }),
            },
          });
        }

        // Verify permissions were created
        const createdCount = await tx.rolePermission.count({
          where: {
            roleId: systemRole.id,
            tenantId: superAdminTenantId,
          },
        });

        if (createdCount !== permissionIds.length) {
          throw new Error(
            `Failed to create all permissions. Expected ${permissionIds.length}, but found ${createdCount}`,
          );
        }
      }

      // Also update the super admin tenant role's permissions if it exists (for backward compatibility)
      // But don't create a new role if it doesn't exist
      const superAdminTenantRole = await tx.role.findFirst({
        where: {
          name: roleName,
          tenantId: superAdminTenantId,
        },
      });

      if (superAdminTenantRole) {
        // Clear existing permissions for the super admin tenant role
        await tx.rolePermission.deleteMany({
          where: {
            roleId: superAdminTenantRole.id,
            tenantId: superAdminTenantId,
          },
        });

        // Create new permissions for the super admin tenant role
        if (permissionIds.length > 0) {
          for (const permissionId of permissionIds) {
            await tx.rolePermission.create({
              data: {
                roleId: superAdminTenantRole.id,
                permissionId,
                tenantId: superAdminTenantId,
                ...(currentUserId && { createdBy: currentUserId }),
              },
            });
          }
        }
      }

      // Fetch updated permissions using transaction client
      const updatedRole = await tx.role.findUnique({
        where: { id: systemRole.id },
        include: {
          rolePermissions: {
            include: {
              permission: {
                select: {
                  id: true,
                  name: true,
                  resource: true,
                  action: true,
                  description: true,
                  tenantId: true,
                },
              },
            },
          },
        },
      });

      if (!updatedRole) {
        throw new NotFoundException('System role not found after update');
      }

      // Build response similar to getRolePermissions
      const tenantSpecificPermissions = updatedRole.rolePermissions.map(
        (rp) => rp.permission,
      );
      const permissionMap = new Map<
        string,
        (typeof updatedRole.rolePermissions)[0]['permission'] & {
          isSystem?: boolean;
        }
      >();

      // Mark tenant-specific permissions as non-default
      tenantSpecificPermissions.forEach((perm) => {
        permissionMap.set(`${perm.resource}:${perm.action}`, {
          ...perm,
          isSystem: false,
        });
      });

      return {
        role: {
          id: updatedRole.id,
          name: updatedRole.name,
          description: updatedRole.description,
          isSystem: updatedRole.isSystem,
          tenantId: updatedRole.tenantId,
        },
        permissions: Array.from(permissionMap.values()),
        tenantSpecificPermissions,
      };
    });

    return result;
  }

  // Assign permissions to a role with tenant isolation and default handling
  // Note: TENANT_ADMIN and ADMIN have the same access - both can manage permissions
  // for roles within their tenant. Only SUPER_ADMIN can manage all roles.
  async assignPermissionsToRole(
    roleId: string,
    permissionIds: string[],
    user: UserPayload,
  ) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    // Verify access: super admin can manage any role
    // TENANT_ADMIN and ADMIN can only manage roles in their tenant (same access level)
    const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
    if (!isSuperAdmin && role.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only manage permissions for roles in your tenant.',
      );
    }

    // If this is a system role (tenantId is null and isSystem is true),
    // update the system role's default permissions directly
    if (role.tenantId === null && role.isSystem) {
      if (!isSuperAdmin) {
        throw new ForbiddenException(
          'Only super admin can manage system role permissions',
        );
      }
      // Use setDefaultRolePermissions which will update the system role's default permissions
      return this.setDefaultRolePermissions(role.name, permissionIds, user);
    }

    // Super admin managing super admin tenant roles sets defaults
    const superAdminTenantId = await this.getSuperAdminTenantId();
    if (isSuperAdmin && role.tenantId === superAdminTenantId) {
      const systemRole = await this.prisma.role.findFirst({
        where: {
          name: role.name,
          tenantId: null,
          isSystem: true,
        },
      });
      if (systemRole) {
        return this.setDefaultRolePermissions(role.name, permissionIds, user);
      }
    }

    // Validate all permissions exist
    const permissions = await this.prisma.permission.findMany({
      where: {
        id: { in: permissionIds },
      },
    });

    if (permissions.length !== permissionIds.length) {
      throw new NotFoundException('One or more permissions not found');
    }

    // Tenant admin can only assign global or their tenant's permissions
    if (!user.roles.includes(ROLES.SUPER_ADMIN)) {
      const invalidPermissions = permissions.filter(
        (perm) => perm.tenantId !== null && perm.tenantId !== user.tenantId,
      );
      if (invalidPermissions.length > 0) {
        throw new ForbiddenException(
          'Access denied. You can only assign global permissions or permissions from your tenant.',
        );
      }
    }

    // Determine tenant context for role permission assignment
    const rolePermissionTenantId =
      role.tenantId || user.tenantId || permissions[0]?.tenantId || null;

    if (!rolePermissionTenantId) {
      throw new ForbiddenException(
        'Cannot assign permissions: tenant context is required.',
      );
    }

    const currentUserId = prismaContextService.getUserId();

    // Update permissions atomically within transaction
    return this.prisma.$transaction(async (tx) => {
      // Remove all existing permissions for this role
      await tx.rolePermission.deleteMany({
        where: { roleId },
      });

      // Assign new permissions individually to support createdBy field
      if (permissionIds.length > 0) {
        for (const permissionId of permissionIds) {
          await tx.rolePermission.create({
            data: {
              roleId,
              permissionId,
              tenantId: rolePermissionTenantId,
              ...(currentUserId && { createdBy: currentUserId }),
            },
          });
        }
      }

      // Return role with updated permissions
      return this.getRolePermissions(roleId);
    });
  }
}
