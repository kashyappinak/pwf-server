/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SoftDeleteUserDto } from './dto/soft-delete-user.dto';
import { prismaContextService } from '../prisma/prisma-context.service';

@Injectable()
export class UserService {
  private readonly includeRelations = {
    tenant: true,
    userRoles: {
      where: { isDelete: false },
      include: { role: true },
    },
  } satisfies Prisma.UserInclude;

  private readonly SALT_ROUNDS = Number(process.env.SALT_ROUNDS) || 10;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get all users, optionally filtered by tenant
   */
  findAll(tenantId?: string) {
    return this.prisma.user.findMany({
      where: {
        ...(tenantId && { tenantId }),
        isDelete: false,
      },
      include: this.includeRelations,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get single user by ID
   */
  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, isDelete: false },
      include: this.includeRelations,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  /**
   * Create new user with roles
   */
  async create(data: CreateUserDto) {
    await this.verifyTenantExists(data.tenantId);

    const normalizedEmail = this.normalizeEmail(data.email);
    const passwordHash = await this.hashPassword(data.password);
    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      await this.verifyEmailUniqueness(normalizedEmail, undefined, tx);

      const user = await tx.user.create({
        data: {
          tenantId: data.tenantId,
          name: data.name.trim(),
          email: normalizedEmail,
          passwordHash,
          isActive: data.isActive ?? true,
          ...(currentUserId && { createdBy: currentUserId }),
        },
        include: this.includeRelations,
      });

      if (data.roleIds?.length) {
        await this.assignRolesToUser(tx, user.id, user.tenantId, data.roleIds);
        // Reload user with updated roles
        return this.getUserWithRelations(user.id, tx);
      }

      return user;
    });
  }

  /**
   * Update user and roles
   */
  async update(id: string, data: UpdateUserDto) {
    // Verify user exists before updating
    await this.findOne(id);

    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      const updateData = await this.buildUpdateData(data, id, tx);

      if (currentUserId) {
        updateData.updatedBy = currentUserId;
      }

      const updatedUser = await tx.user.update({
        where: { id },
        data: updateData,
      });

      if (data.roleIds !== undefined) {
        await this.updateUserRoles(tx, id, updatedUser.tenantId, data.roleIds);
      }

      return this.getUserWithRelations(updatedUser.id, tx);
    });
  }

  /**
   * Soft delete user
   */
  async remove(id: string, data: SoftDeleteUserDto, currentUserId: string) {
    // Verify user exists and is not deleted
    await this.findOne(id);

    const deletedAt = data.deletedAt ? new Date(data.deletedAt) : new Date();

    return this.prisma.$transaction(async (tx) => {
      try {
        // Soft delete all UserRoles for this user
        await tx.userRole.updateMany({
          where: {
            userId: id,
            isDelete: false,
          },
          data: {
            isDelete: true,
            deletedAt,
            deletedBy: currentUserId,
          },
        });

        const updatedUser = await tx.user.update({
          where: {
            id,
            isDelete: false,
          },
          data: {
            isDelete: true,
            deletedAt,
            deletedBy: currentUserId,
            updatedAt: new Date(),
          },
        });

        return this.getUserWithRelations(updatedUser.id, tx);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new BadRequestException(
            'Failed to soft delete user - user may already be deleted',
          );
        }
        throw error;
      }
    });
  }

  // ==================== Private Helper Methods ====================

  private getUserWithRelations(id: string, tx?: Prisma.TransactionClient) {
    const client = tx || this.prisma;
    return client.user.findUniqueOrThrow({
      where: { id },
      include: this.includeRelations,
    });
  }

  private async verifyTenantExists(tenantId: string) {
    await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
    });
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  private async verifyEmailUniqueness(
    email: string,
    excludeUserId?: string,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx || this.prisma;
    const existingUser = await client.user.findFirst({
      where: {
        email,
        ...(excludeUserId && { id: { not: excludeUserId } }),
      },
    });

    if (existingUser) {
      throw new BadRequestException(
        `A user with email ${email} already exists`,
      );
    }
  }

  private async buildUpdateData(
    data: UpdateUserDto,
    userId: string,
    tx: Prisma.TransactionClient,
  ): Promise<Prisma.UserUpdateInput> {
    const updateData: Prisma.UserUpdateInput = {};

    if (data.name !== undefined) {
      updateData.name = data.name.trim();
    }

    if (data.email !== undefined) {
      const normalizedEmail = this.normalizeEmail(data.email);
      await this.verifyEmailUniqueness(normalizedEmail, userId, tx);
      updateData.email = normalizedEmail;
    }

    if (data.isActive !== undefined) {
      updateData.isActive = data.isActive;
    }

    if (data.password) {
      updateData.passwordHash = await this.hashPassword(data.password);
    }

    return updateData;
  }

  private async assignRolesToUser(
    tx: Prisma.TransactionClient,
    userId: string,
    tenantId: string,
    roleIds: string[],
  ) {
    if (roleIds.length === 0) return;

    const currentUserId = prismaContextService.getUserId();

    // Check for existing UserRoles (both active and soft-deleted)
    const existingUserRoles = await tx.userRole.findMany({
      where: {
        userId,
        roleId: { in: roleIds },
      },
      select: { roleId: true, isDelete: true },
    });

    const activeRoleIds = new Set(
      existingUserRoles.filter((ur) => !ur.isDelete).map((ur) => ur.roleId),
    );
    const softDeletedRoleIds = existingUserRoles
      .filter((ur) => ur.isDelete)
      .map((ur) => ur.roleId);

    // Restore soft-deleted roles first
    const rolesToRestore = roleIds.filter((roleId) =>
      softDeletedRoleIds.includes(roleId),
    );
    if (rolesToRestore.length > 0) {
      await tx.userRole.updateMany({
        where: {
          userId,
          roleId: { in: rolesToRestore },
          isDelete: true,
        },
        data: {
          isDelete: false,
          deletedAt: null,
          deletedBy: null,
          ...(currentUserId && { updatedBy: currentUserId }),
        },
      });
    }

    // Create new roles (exclude both active and restored roles)
    const allExistingRoleIds = new Set([
      ...Array.from(activeRoleIds),
      ...softDeletedRoleIds,
    ]);
    const newRoleIds = roleIds.filter(
      (roleId) => !allExistingRoleIds.has(roleId),
    );

    for (const roleId of newRoleIds) {
      await tx.userRole.create({
        data: {
          tenantId,
          userId,
          roleId,
          ...(currentUserId && { createdBy: currentUserId }),
        },
      });
    }
  }

  private async updateUserRoles(
    tx: Prisma.TransactionClient,
    userId: string,
    tenantId: string,
    roleIds: string[],
  ) {
    const currentUserId = prismaContextService.getUserId();
    const now = new Date();

    // Get all existing active UserRoles
    const existingUserRoles = await tx.userRole.findMany({
      where: {
        userId,
        isDelete: false,
      },
      select: { id: true, roleId: true },
    });

    const existingRoleIds = new Set(existingUserRoles.map((ur) => ur.roleId));
    const newRoleIdsSet = new Set(roleIds);

    // Find roles to remove (in existing but not in new list)
    const rolesToRemove = existingUserRoles.filter(
      (ur) => !newRoleIdsSet.has(ur.roleId),
    );

    // Soft delete removed roles
    if (rolesToRemove.length > 0) {
      await tx.userRole.updateMany({
        where: {
          userId,
          roleId: { in: rolesToRemove.map((ur) => ur.roleId) },
          isDelete: false,
        },
        data: {
          isDelete: true,
          deletedAt: now,
          ...(currentUserId && { deletedBy: currentUserId }),
        },
      });
    }

    // Update updatedBy for roles that remain (roles that are in both existing and new)
    const rolesToUpdate = existingUserRoles.filter((ur) =>
      newRoleIdsSet.has(ur.roleId),
    );
    if (rolesToUpdate.length > 0 && currentUserId) {
      await tx.userRole.updateMany({
        where: {
          userId,
          roleId: { in: rolesToUpdate.map((ur) => ur.roleId) },
          isDelete: false,
        },
        data: {
          updatedBy: currentUserId,
        },
      });
    }

    // Handle new roles and restore soft-deleted roles
    const newRoleIds = roleIds.filter((roleId) => !existingRoleIds.has(roleId));
    if (newRoleIds.length > 0) {
      await this.assignRolesToUser(tx, userId, tenantId, newRoleIds);
    }
  }
}
