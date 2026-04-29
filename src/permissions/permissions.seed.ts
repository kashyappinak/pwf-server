/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { PrismaClient } from '@prisma/client';
import { STANDARD_PERMISSIONS } from '../constants';

const prisma = new PrismaClient();

/**
 * Seed standard permissions into the database
 * Run this after creating the Permission and RolePermission tables
 * @param tenantId Optional tenant ID. If not provided, creates global permissions (tenantId = null)
 */
export async function seedPermissions(tenantId?: string) {
  console.log(
    `Seeding permissions${tenantId ? ` for tenant ${tenantId}` : ' (global)'}...`,
  );

  const finalTenantId: string | null = tenantId ?? null;

  for (const perm of STANDARD_PERMISSIONS) {
    await prisma.permission.upsert({
      where: {
        resource_action_tenantId: {
          resource: perm.resource,
          action: perm.action,
          tenantId: finalTenantId,
        },
      } as any, // Type assertion needed until Prisma Client is regenerated
      update: {
        name: perm.name,
        description: perm.description || null,
      },
      create: {
        tenantId: finalTenantId,
        name: perm.name,
        resource: perm.resource,
        action: perm.action,
        description: perm.description || null,
      },
    });
  }

  console.log(`Seeded ${STANDARD_PERMISSIONS.length} permissions`);
}

/**
 * Assign permissions to a role
 */
export async function assignPermissionsToRole(
  roleName: string,
  permissions: Array<{ resource: string; action: string }>,
  tenantId?: string,
) {
  const role = await prisma.role.findFirst({
    where: {
      name: roleName,
      tenantId: tenantId ?? null,
    },
  });

  if (!role) {
    throw new Error(
      `Role ${roleName} not found${tenantId ? ` for tenant ${tenantId}` : ''}`,
    );
  }

  // Use role's tenantId if not provided
  const roleTenantId = role.tenantId || tenantId;
  if (!roleTenantId) {
    throw new Error('Tenant ID is required for role permission assignment');
  }

  for (const perm of permissions) {
    // Find permission - check tenant-specific first, then global
    const permission = await prisma.permission.findFirst({
      where: {
        resource: perm.resource,
        action: perm.action,
        OR: [
          { tenantId: roleTenantId },
          { tenantId: null }, // Global permissions
        ],
      },
    });

    if (permission) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          tenantId: roleTenantId,
          roleId: role.id,
          permissionId: permission.id,
        },
      });
    }
  }

  console.log(`Assigned ${permissions.length} permissions to role ${roleName}`);
}

// Run if called directly
if (require.main === module) {
  // Get tenantId from command line args if provided
  const tenantId = process.argv[2] || undefined;

  seedPermissions(tenantId)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
