/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { SoftDeleteTenantDto } from './dto/soft-delete-tenant.dto';
import { prismaContextService } from '../prisma/prisma-context.service';

@Injectable()
export class TenantService {
  // Reusable include relations for tenant queries
  private readonly includeRelations = {
    tenantSettings: true,
    users: true,
    roles: true,
  } satisfies Prisma.TenantInclude;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all tenants, optionally filtered
   */
  findAll() {
    return this.prisma.tenant.findMany({
      where: {
        isDelete: false,
      },
      include: this.includeRelations,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get single tenant by ID
   */
  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        id,
        isDelete: false,
      },
      include: this.includeRelations,
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    return tenant;
  }

  /**
   * Create new tenant with roles and permissions
   */
  async create(data: CreateTenantDto) {
    const normalizedEmail = this.normalizeEmail(data.email);
    const currentUserId = prismaContextService.getUserId();

    return await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        // Check if email exists and handle deleted tenants
        await this.handleEmailForCreation(normalizedEmail, tx);

        // Create tenant with audit fields
        const tenant = await tx.tenant.create({
          data: {
            name: data.name.trim(),
            email: normalizedEmail,
            contactNumber: data.contactNumber?.trim() || null,
            address: data.address?.trim() || null,
            city: data.city?.trim() || null,
            state: data.state?.trim() || null,
            country: data.country?.trim() || null,
            zipCode: data.zipCode?.trim() || null,
            isActive: data.isActive !== undefined ? data.isActive : true,
            ...(currentUserId && { createdBy: currentUserId }),
          },
          include: this.includeRelations,
        });

        // Get system roles to clone for tenant
        const systemRoles = await tx.role.findMany({
          where: {
            isSystem: true,
            tenantId: null,
          },
          select: {
            name: true,
            description: true,
          },
        });

        // Filter out SUPER_ADMIN and prepare tenant roles
        const tenantRolesData = systemRoles
          .filter((role) => role.name !== 'SUPER_ADMIN')
          .map((role) => ({
            name: role.name,
            description: role.description,
            tenantId: tenant.id,
            isSystem: false,
            ...(currentUserId && { createdBy: currentUserId }),
          }));

        // Create tenant roles individually to support createdBy field
        if (tenantRolesData.length > 0) {
          for (const roleData of tenantRolesData) {
            await tx.role.create({
              data: roleData,
            });
          }
        }

        // Get all created tenant roles
        const createdTenantRoles = await tx.role.findMany({
          where: {
            tenantId: tenant.id,
          },
        });

        // For each tenant role, copy permissions from the corresponding system role
        for (const tenantRole of createdTenantRoles) {
          // Get system role with its permissions (where tenantId is null and isSystem is true)
          const systemRole = await tx.role.findFirst({
            where: {
              name: tenantRole.name,
              tenantId: null,
              isSystem: true,
            },
            include: {
              rolePermissions: {
                include: {
                  permission: {
                    select: {
                      id: true,
                      tenantId: true,
                    },
                  },
                },
              },
            },
          });

          // Copy system role permissions to new tenant role
          if (systemRole && systemRole.rolePermissions.length > 0) {
            // Filter to only global permissions (system permissions should be global)
            const globalPermissions = systemRole.rolePermissions
              .filter((rp) => rp.permission.tenantId === null)
              .map((rp) => rp.permissionId);

            if (globalPermissions.length > 0) {
              // Create RolePermissions individually to support createdBy field
              for (const permissionId of globalPermissions) {
                await tx.rolePermission.create({
                  data: {
                    tenantId: tenant.id,
                    roleId: tenantRole.id,
                    permissionId,
                    ...(currentUserId && { createdBy: currentUserId }),
                  },
                });
              }
            }
          }
        }

        // Create default tenant settings
        await tx.tenantSetting.create({
          data: {
            tenantId: tenant.id,
            settings: {
              theme: 'light',
              timezone: 'UTC',
              features: [],
            },
          },
        });

        // Return tenant with all relations
        return this.getTenantWithRelations(tenant.id, tx);
      },
    );
  }

  /**
   * Update tenant
   */
  async update(id: string, data: UpdateTenantDto) {
    // Verify tenant exists before updating
    await this.findOne(id);

    const currentUserId = prismaContextService.getUserId();

    return await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        const updateData = await this.buildUpdateData(data, id, tx);

        if (currentUserId) {
          updateData.updatedBy = currentUserId;
        }

        const updatedTenant = await tx.tenant.update({
          where: { id },
          data: updateData,
        });

        return this.getTenantWithRelations(updatedTenant.id, tx);
      },
    );
  }

  /**
   * Soft delete tenant and all related records
   */
  async remove(id: string, data: SoftDeleteTenantDto, currentUserId: string) {
    // Verify tenant exists and is not deleted
    await this.findOne(id);

    const deletedAt = data?.deletedAt ? new Date(data.deletedAt) : new Date();

    return await this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        try {
          // Soft delete all related records first
          // Only update records that are not already deleted
          const softDeleteData = {
            isDelete: true,
            deletedAt,
            deletedBy: currentUserId,
          };

          // Soft delete Users
          await tx.user.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete Roles (only tenant-specific roles, not system roles)
          await tx.role.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete Holidays
          await tx.holiday.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete UserRoles
          await tx.userRole.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete LeaveBalances
          await tx.leaveBalance.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete Leaves
          await tx.leave.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete AuditLogs
          await tx.auditLog.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete Permissions (only tenant-specific permissions)
          await tx.permission.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete RolePermissions
          await tx.rolePermission.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete Teams
          await tx.team.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete TeamMembers
          await tx.teamMember.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Soft delete TenantSetting
          await tx.tenantSetting.updateMany({
            where: {
              tenantId: id,
              isDelete: false,
            },
            data: softDeleteData,
          });

          // Finally, soft delete the tenant itself
          const updatedTenant = await tx.tenant.update({
            where: {
              id,
              isDelete: false, // Only update if not already deleted
            },
            data: {
              isDelete: true,
              deletedAt,
              deletedBy: currentUserId,
              // updatedAt is automatically handled by Prisma @updatedAt
            },
          });

          // Return tenant with relations
          return this.getTenantWithRelations(updatedTenant.id, tx);
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2025'
          ) {
            throw new BadRequestException(
              'Failed to soft delete tenant - tenant may already be deleted or does not exist',
            );
          }
          throw error;
        }
      },
    );
  }

  // ==================== Private Helper Methods ====================

  private getTenantWithRelations(id: string, tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    return client.tenant.findUniqueOrThrow({
      where: { id },
      include: this.includeRelations,
    });
  }

  private normalizeEmail(email?: string): string {
    if (!email) {
      throw new BadRequestException('Email is required');
    }
    const normalized = email.trim().toLowerCase();
    if (normalized === '') {
      throw new BadRequestException('Email cannot be empty');
    }
    return normalized;
  }

  private async handleEmailForCreation(
    email: string,
    tx: Prisma.TransactionClient,
  ) {
    // Check for ANY tenant with this email (including deleted) since email cannot be reused
    const existingTenant = await tx.tenant.findFirst({
      where: {
        email,
      },
    });

    if (existingTenant) {
      // Tenant with this email exists (deleted or not) - cannot reuse email
      throw new BadRequestException(
        `A tenant with email ${email} already exists`,
      );
    }
  }

  private async verifyEmailUniqueness(
    email: string,
    excludeTenantId?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx || this.prisma;
    // Check for ANY tenant with this email (including deleted) since email cannot be reused
    // Excluding the tenant being updated
    const existingTenant = await client.tenant.findFirst({
      where: {
        email,
        ...(excludeTenantId && { id: { not: excludeTenantId } }),
      },
    });

    if (existingTenant) {
      throw new BadRequestException(
        `A tenant with email ${email} already exists`,
      );
    }
  }

  private async buildUpdateData(
    data: UpdateTenantDto,
    tenantId: string,
    tx: Prisma.TransactionClient,
  ): Promise<Prisma.TenantUpdateInput> {
    const updateData: Prisma.TenantUpdateInput = {};

    if (data.name !== undefined) {
      updateData.name = data.name.trim();
    }

    if (data.email !== undefined) {
      const normalizedEmail = this.normalizeEmail(data.email);
      await this.verifyEmailUniqueness(normalizedEmail, tenantId, tx);
      updateData.email = normalizedEmail;
    }

    if (data.contactNumber !== undefined) {
      updateData.contactNumber = data.contactNumber?.trim() || null;
    }

    if (data.address !== undefined) {
      updateData.address = data.address?.trim() || null;
    }

    if (data.city !== undefined) {
      updateData.city = data.city?.trim() || null;
    }

    if (data.state !== undefined) {
      updateData.state = data.state?.trim() || null;
    }

    if (data.country !== undefined) {
      updateData.country = data.country?.trim() || null;
    }

    if (data.zipCode !== undefined) {
      updateData.zipCode = data.zipCode?.trim() || null;
    }

    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    return updateData;
  }
}
