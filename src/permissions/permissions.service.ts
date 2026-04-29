/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UserPayload } from '../interfaces';
import { ROLES, RESOURCES, STANDARD_PERMISSIONS } from '../constants';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  // Get all permissions for the current user (derived from user's roles)
  async getUserPermissions(user: UserPayload): Promise<{
    userId: string;
    permissions: Array<{
      id: string;
      name: string;
      resource: string;
      action: string;
      description: string | null;
    }>;
    resourcePermissions: Record<string, string[]>;
  }> {
    // Get user with roles and permissions (only active, non-deleted roles)
    const userWithRoles = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        userRoles: {
          where: { isDelete: false },
          include: {
            role: {
              include: {
                rolePermissions: {
                  where: { isDelete: false },
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!userWithRoles) {
      throw new NotFoundException('User not found');
    }

    // Filter out deleted roles and get only active roles
    const activeUserRoles = userWithRoles.userRoles.filter(
      (ur) => !ur.role.isDelete,
    );

    // Get roles from database (only active roles)
    const freshRoles = activeUserRoles.map((ur) => ur.role.name);

    // Collect unique permissions from user's roles
    const permissionMap = new Map<
      string,
      {
        id: string;
        name: string;
        resource: string;
        action: string;
        description: string | null;
      }
    >();

    // Super admin has all permissions
    if (freshRoles.includes(ROLES.SUPER_ADMIN)) {
      const allPermissions = await this.prisma.permission.findMany({
        where: {
          OR: [{ tenantId: null }, { tenantId: userWithRoles.tenantId }],
        },
      });

      // Use DB permissions or fallback to standard permissions
      if (allPermissions.length > 0) {
        allPermissions.forEach((perm) => {
          permissionMap.set(`${perm.resource}:${perm.action}`, {
            id: perm.id,
            name: perm.name,
            resource: perm.resource,
            action: perm.action,
            description: perm.description,
          });
        });
      } else {
        STANDARD_PERMISSIONS.forEach((perm) => {
          permissionMap.set(`${perm.resource}:${perm.action}`, {
            id: `temp-${perm.resource}-${perm.action}`,
            name: perm.name,
            resource: perm.resource,
            action: perm.action,
            description: perm.description || null,
          });
        });
      }
    } else {
      // Get super admin tenant ID to lookup default permissions
      const superAdminEmail =
        process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';
      const superAdminTenant = await this.prisma.tenant.findUnique({
        where: { email: superAdminEmail },
      });
      const superAdminTenantId = superAdminTenant?.id;

      // Track tenant-specific permissions to override defaults later
      const rolePermissionsMap = new Map<string, boolean>();

      // Collect tenant-specific permissions from user's roles via RolePermission
      activeUserRoles.forEach((userRole) => {
        userRole.role.rolePermissions.forEach((rolePerm) => {
          // Filter RolePermission by tenantId to ensure tenant isolation
          if (rolePerm.tenantId === userWithRoles.tenantId) {
            const perm = rolePerm.permission;
            // Include global permissions or permissions from user's tenant
            if (
              perm.tenantId === null ||
              perm.tenantId === userWithRoles.tenantId
            ) {
              const key = `${perm.resource}:${perm.action}`;
              permissionMap.set(key, {
                id: perm.id,
                name: perm.name,
                resource: perm.resource,
                action: perm.action,
                description: perm.description,
              });
              rolePermissionsMap.set(key, true);
            }
          }
        });
      });

      // Merge default permissions from super admin tenant if user is not super admin
      if (superAdminTenantId && userWithRoles.tenantId !== superAdminTenantId) {
        for (const userRole of activeUserRoles) {
          // Get default permissions for this role from super admin tenant
          const defaultRole = await this.prisma.role.findFirst({
            where: {
              name: userRole.role.name,
              tenantId: superAdminTenantId,
              isDelete: false,
            },
            include: {
              rolePermissions: {
                where: { isDelete: false },
                include: {
                  permission: true,
                },
              },
            },
          });

          if (defaultRole) {
            defaultRole.rolePermissions.forEach((rolePerm) => {
              const perm = rolePerm.permission;
              const key = `${perm.resource}:${perm.action}`;

              // Add default permission only if tenant-specific doesn't exist
              if (!rolePermissionsMap.has(key) && perm.tenantId === null) {
                permissionMap.set(key, {
                  id: perm.id,
                  name: perm.name,
                  resource: perm.resource,
                  action: perm.action,
                  description: perm.description,
                });
              }
            });
          }
        }
      }
    }

    // Build resource permissions map grouped by resource
    const resourcePermissions: Record<string, string[]> = {};
    permissionMap.forEach((perm) => {
      if (!resourcePermissions[perm.resource]) {
        resourcePermissions[perm.resource] = [];
      }
      if (!resourcePermissions[perm.resource].includes(perm.action)) {
        resourcePermissions[perm.resource].push(perm.action);
      }
    });

    return {
      userId: user.id,
      permissions: Array.from(permissionMap.values()),
      resourcePermissions,
    };
  }

  // Get permissions for a specific user
  async getUserPermissionsById(userId: string): Promise<{
    userId: string;
    permissions: Array<{
      id: string;
      name: string;
      resource: string;
      action: string;
      description: string | null;
    }>;
    resourcePermissions: Record<string, string[]>;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          where: { isDelete: false },
          include: {
            role: {
              include: {
                rolePermissions: {
                  where: { isDelete: false },
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Filter out deleted roles and get only active roles
    const activeUserRoles = user.userRoles.filter((ur) => !ur.role.isDelete);

    // Check if user is super admin
    const isSuperAdmin = activeUserRoles.some(
      (ur) => ur.role.name === ROLES.SUPER_ADMIN,
    );

    const permissionMap = new Map<
      string,
      {
        id: string;
        name: string;
        resource: string;
        action: string;
        description: string | null;
      }
    >();

    if (isSuperAdmin) {
      // Super admin has all permissions (global and tenant-specific)
      const allPermissions = await this.prisma.permission.findMany({
        where: {
          OR: [
            { tenantId: null }, // Global permissions
            { tenantId: user.tenantId }, // Tenant-specific permissions
          ],
        },
      });

      // If permissions exist in DB, use them
      if (allPermissions.length > 0) {
        allPermissions.forEach((perm) => {
          permissionMap.set(`${perm.resource}:${perm.action}`, {
            id: perm.id,
            name: perm.name,
            resource: perm.resource,
            action: perm.action,
            description: perm.description,
          });
        });
      } else {
        // Fallback: Use standard permissions if DB is empty
        STANDARD_PERMISSIONS.forEach((perm) => {
          permissionMap.set(`${perm.resource}:${perm.action}`, {
            id: `temp-${perm.resource}-${perm.action}`, // Temporary ID
            name: perm.name,
            resource: perm.resource,
            action: perm.action,
            description: perm.description || null,
          });
        });
      }
    } else {
      // Get super admin tenant ID to lookup default permissions
      const superAdminEmail =
        process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';
      const superAdminTenant = await this.prisma.tenant.findUnique({
        where: { email: superAdminEmail },
      });
      const superAdminTenantId = superAdminTenant?.id;

      // Track tenant-specific permissions to override defaults later
      const rolePermissionsMap = new Map<string, boolean>();

      // Collect tenant-specific permissions from user's roles via RolePermission
      activeUserRoles.forEach((userRole) => {
        userRole.role.rolePermissions.forEach((rolePerm) => {
          // Filter RolePermission by tenantId to ensure tenant isolation
          if (rolePerm.tenantId === user.tenantId) {
            const perm = rolePerm.permission;
            // Include global permissions or permissions from user's tenant
            if (perm.tenantId === null || perm.tenantId === user.tenantId) {
              const key = `${perm.resource}:${perm.action}`;
              permissionMap.set(key, {
                id: perm.id,
                name: perm.name,
                resource: perm.resource,
                action: perm.action,
                description: perm.description,
              });
              rolePermissionsMap.set(key, true);
            }
          }
        });
      });

      // Merge default permissions from super admin tenant if user is not super admin
      if (superAdminTenantId && user.tenantId !== superAdminTenantId) {
        for (const userRole of activeUserRoles) {
          // Get default permissions for this role from super admin tenant
          const defaultRole = await this.prisma.role.findFirst({
            where: {
              name: userRole.role.name,
              tenantId: superAdminTenantId,
              isDelete: false,
            },
            include: {
              rolePermissions: {
                where: { isDelete: false },
                include: {
                  permission: true,
                },
              },
            },
          });

          if (defaultRole) {
            defaultRole.rolePermissions.forEach((rolePerm) => {
              const perm = rolePerm.permission;
              const key = `${perm.resource}:${perm.action}`;

              // Add default permission only if tenant-specific doesn't exist
              if (!rolePermissionsMap.has(key) && perm.tenantId === null) {
                permissionMap.set(key, {
                  id: perm.id,
                  name: perm.name,
                  resource: perm.resource,
                  action: perm.action,
                  description: perm.description,
                });
              }
            });
          }
        }
      }
    }

    const resourcePermissions: Record<string, string[]> = {};
    permissionMap.forEach((perm) => {
      if (!resourcePermissions[perm.resource]) {
        resourcePermissions[perm.resource] = [];
      }
      if (!resourcePermissions[perm.resource].includes(perm.action)) {
        resourcePermissions[perm.resource].push(perm.action);
      }
    });

    return {
      userId: user.id,
      permissions: Array.from(permissionMap.values()),
      resourcePermissions,
    };
  }

  // Check if user has specific permissions
  async checkPermissions(
    user: UserPayload,
    permissionsToCheck: Array<{ resource: string; action: string }>,
  ): Promise<
    Record<string, { resource: string; action: string; allowed: boolean }>
  > {
    const userPermissions = await this.getUserPermissions(user);
    const result: Record<
      string,
      { resource: string; action: string; allowed: boolean }
    > = {};

    permissionsToCheck.forEach((perm) => {
      const key = `${perm.resource}:${perm.action}`;
      const allowed =
        userPermissions.resourcePermissions[perm.resource]?.includes(
          perm.action,
        ) || false;
      result[key] = {
        resource: perm.resource,
        action: perm.action,
        allowed,
      };
    });

    return result;
  }

  // Check if user has a specific permission
  async hasPermission(
    user: UserPayload,
    resource: string,
    action: string,
  ): Promise<boolean> {
    const userPermissions = await this.getUserPermissions(user);
    return (
      userPermissions.resourcePermissions[resource]?.includes(action) || false
    );
  }

  // Check if user has all CRUD permissions (create, read, update, delete) for a resource
  async hasAllCrudPermissions(
    user: UserPayload,
    resource: string,
  ): Promise<boolean> {
    const userPermissions = await this.getUserPermissions(user);
    const resourceActions = userPermissions.resourcePermissions[resource] || [];
    const crudActions = ['create', 'read', 'update', 'delete'];
    return crudActions.every((action) => resourceActions.includes(action));
  }

  // Get all permissions available to the user's tenant
  // Note: TENANT_ADMIN and ADMIN have the same access - both can see
  // global permissions + their tenant's permissions
  // Tenant permissions are excluded as they are only for superadmin (role-based access)
  async getAllPermissions(user: UserPayload): Promise<
    Array<{
      id: string;
      name: string;
      resource: string;
      action: string;
      description: string | null;
      tenantId: string | null;
    }>
  > {
    // Super admin can see all permissions except tenant (tenant CRUD is role-based only)
    if (user.roles.includes(ROLES.SUPER_ADMIN)) {
      return await this.prisma.permission.findMany({
        where: {
          resource: { not: RESOURCES.TENANT },
        },
        orderBy: [{ resource: 'asc' }, { action: 'asc' }],
      });
    }

    // TENANT_ADMIN and ADMIN see global permissions + their tenant's permissions (same access)
    // Exclude tenant permissions as they are only for superadmin
    return await this.prisma.permission.findMany({
      where: {
        AND: [
          {
            OR: [
              { tenantId: null }, // Global permissions
              { tenantId: user.tenantId }, // Tenant-specific permissions
            ],
          },
          {
            resource: { not: RESOURCES.TENANT },
          },
        ],
      },
      orderBy: [{ resource: 'asc' }, { action: 'asc' }],
    });
  }
}
