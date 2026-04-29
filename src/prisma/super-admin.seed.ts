/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { STANDARD_PERMISSIONS, ROLES } from '../constants';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);
  private superAdminTenantId!: string;
  private superAdminRoleId!: string;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.seedSuperAdminTenant();
      await this.seedSystemRoles();
      await this.seedPermissions();
      await this.seedSuperAdminUser();
      this.logger.log('✅ Super Admin seed completed');
    } catch (error) {
      this.logger.error(
        '❌ Super Admin seed failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private async seedSuperAdminTenant() {
    const email =
      process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';

    const tenant = await this.prisma.tenant.upsert({
      where: { email },
      update: {},
      create: {
        name: 'Super Admin Tenant',
        email,
        isActive: true,
      },
    });

    this.superAdminTenantId = tenant.id;
  }

  private async seedSystemRoles() {
    // Use roles from constants file
    const roles = Object.values(ROLES);

    // Use transaction to ensure atomicity with increased timeout
    await this.prisma.$transaction(
      async (tx) => {
        for (const roleName of roles) {
          // Try to find existing role first
          const existingRole = await tx.role.findFirst({
            where: {
              name: roleName,
              tenantId: null,
            },
          });

          if (existingRole) {
            // Update existing role to ensure isSystem is true
            await tx.role.update({
              where: { id: existingRole.id },
              data: { isSystem: true },
            });

            if (roleName === 'SUPER_ADMIN') {
              this.superAdminRoleId = existingRole.id;
            }
          } else {
            // Create new role - omit tenantId to let it be null
            const newRole = await tx.role.create({
              data: {
                name: roleName,
                isSystem: true,
              },
            });

            if (roleName === 'SUPER_ADMIN') {
              this.superAdminRoleId = newRole.id;
            }
          }
        }
      },
      {
        timeout: 30000, // 30 seconds timeout
      },
    );

    // Verify SUPER_ADMIN role was seeded
    if (!this.superAdminRoleId) {
      const superAdminRole = await this.prisma.role.findFirst({
        where: {
          name: 'SUPER_ADMIN',
          tenantId: null,
        },
      });

      if (!superAdminRole) {
        throw new Error('SUPER_ADMIN role not seeded');
      }

      this.superAdminRoleId = superAdminRole.id;
    }
  }

  private async seedPermissions() {
    this.logger.log('Seeding global permissions...');

    const finalTenantId: string | null = null; // Global permissions

    for (const perm of STANDARD_PERMISSIONS) {
      // Check if permission already exists
      const existing = await this.prisma.permission.findFirst({
        where: {
          resource: perm.resource,
          action: perm.action,
          tenantId: finalTenantId,
        },
      });

      if (existing) {
        // Update existing permission
        await this.prisma.permission.update({
          where: { id: existing.id },
          data: {
            name: perm.name,
            description: perm.description || null,
          },
        });
      } else {
        // Create new permission
        await this.prisma.permission.create({
          data: {
            tenantId: finalTenantId,
            name: perm.name,
            resource: perm.resource,
            action: perm.action,
            description: perm.description || null,
          },
        });
      }
    }

    this.logger.log(
      `✅ Seeded ${STANDARD_PERMISSIONS.length} global permissions`,
    );
  }

  private async seedSuperAdminUser() {
    const email =
      process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';

    if (!process.env.SUPER_ADMIN_PASSWORD) {
      throw new Error('SUPER_ADMIN_PASSWORD is required');
    }

    const passwordHash = await bcrypt.hash(
      process.env.SUPER_ADMIN_PASSWORD,
      10,
    );

    const user = await this.prisma.user.upsert({
      where: { email },
      update: {
        passwordHash,
        isActive: true,
      },
      create: {
        name: 'Super Admin',
        email,
        passwordHash,
        isActive: true,
        tenantId: this.superAdminTenantId,
      },
    });

    await this.prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: this.superAdminRoleId,
        },
      },
      update: {},
      create: {
        tenantId: user.tenantId,
        userId: user.id,
        roleId: this.superAdminRoleId,
      },
    });
  }
}
