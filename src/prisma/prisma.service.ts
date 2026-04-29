/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { prismaContextService } from './prisma-context.service';

// Create PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX ?? 10),
});

// List of models that have audit fields (using Prisma model names in camelCase)
const modelsWithAuditFields = [
  'tenant',
  'user',
  'role',
  'team',
  'teamMember',
  'userRole',
  'tenantSetting',
  'leaveBalance',
  'leave',
  'holiday',
  'auditLog',
  'permission',
  'rolePermission',
  'policy',
];

// Helper function to get current user ID
function getCurrentUserId(): string | undefined {
  return prismaContextService.getUserId();
}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly client: any;
  private readonly baseClient: PrismaClient;

  constructor() {
    this.baseClient = new PrismaClient({
      adapter: new PrismaPg(pool),
      log: ['error', 'warn'],
    });

    const baseClient = this.baseClient; // Capture for closure

    this.client = baseClient.$extends({
      query: {
        $allModels: {
          async create({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              if (
                args.data &&
                typeof args.data === 'object' &&
                !Array.isArray(args.data)
              ) {
                const data = args.data as Record<string, unknown>;
                const userId = getCurrentUserId();
                if (userId && !('createdBy' in data)) {
                  data.createdBy = userId;
                  console.log(
                    `[Prisma Extension] Setting createdBy=${userId} for model=${model}`,
                  );
                } else if (!userId) {
                  console.warn(
                    `[Prisma Extension] No userId found for model=${model}`,
                  );
                }
              }
            }
            return query(args);
          },
          async createMany({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              if (args.data && Array.isArray(args.data)) {
                const userId = getCurrentUserId();
                args.data.forEach((item) => {
                  if (item && typeof item === 'object') {
                    const data = item as Record<string, unknown>;
                    if (userId && !('createdBy' in data)) {
                      data.createdBy = userId;
                    }
                  }
                });
              }
            }
            return query(args);
          },
          async update({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              if (args.data && typeof args.data === 'object') {
                const data = args.data as Record<string, unknown>;
                const userId = getCurrentUserId();
                if (userId && !('updatedBy' in data)) {
                  data.updatedBy = userId;
                }
              }
            }
            return query(args);
          },
          async updateMany({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              if (args.data && typeof args.data === 'object') {
                const data = args.data as Record<string, unknown>;
                const userId = getCurrentUserId();
                if (userId && !('updatedBy' in data)) {
                  data.updatedBy = userId;
                }
              }
            }
            return query(args);
          },
          async delete({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              // Convert delete to update (soft delete)
              const userId = getCurrentUserId();
              // Use baseClient to perform update directly (bypassing extensions to avoid circular reference)
              // We explicitly set deletedBy, deletedAt, and isDelete, so we don't need updatedBy
              return (baseClient as any)[model].update({
                where: args.where,
                data: {
                  deletedBy: userId,
                  deletedAt: new Date(),
                  isDelete: true,
                },
              });
            }
            return query(args);
          },
          async deleteMany({ model, args, query }) {
            if (modelsWithAuditFields.includes(model)) {
              // Convert deleteMany to updateMany (soft delete)
              const userId = getCurrentUserId();
              // Use baseClient to perform updateMany directly (bypassing extensions to avoid circular reference)
              // We explicitly set deletedBy, deletedAt, and isDelete, so we don't need updatedBy
              return (baseClient as any)[model].updateMany({
                where: args.where,
                data: {
                  deletedBy: userId,
                  deletedAt: new Date(),
                  isDelete: true,
                },
              });
            }
            return query(args);
          },
        },
      },
    });
  }

  // Use Proxy to forward all property access
  get tenant() {
    return this.client.tenant;
  }

  get user() {
    return this.client.user;
  }

  get role() {
    return this.client.role;
  }

  get team() {
    return this.client.team;
  }

  get teamMember() {
    return this.client.teamMember;
  }

  get userRole() {
    return this.client.userRole;
  }

  get tenantSetting() {
    return this.client.tenantSetting;
  }

  get leaveBalance() {
    return this.client.leaveBalance;
  }

  get leave() {
    return this.client.leave;
  }

  get holiday() {
    return this.client.holiday;
  }

  get auditLog() {
    return this.client.auditLog;
  }

  get permission() {
    return this.client.permission;
  }

  get rolePermission() {
    return this.client.rolePermission;
  }

  get policy() {
    return this.client.policy;
  }

  $connect() {
    return this.client.$connect();
  }

  $disconnect() {
    return this.client.$disconnect();
  }

  $transaction(...args: any[]) {
    return this.client.$transaction(...args);
  }

  $executeRaw(...args: any[]) {
    return this.client.$executeRaw(...args);
  }

  $executeRawUnsafe(...args: any[]) {
    return this.client.$executeRawUnsafe(...args);
  }

  $queryRaw(...args: any[]) {
    return this.client.$queryRaw(...args);
  }

  $queryRawUnsafe(...args: any[]) {
    return this.client.$queryRawUnsafe(...args);
  }

  // Connect to database on module initialization
  async onModuleInit() {
    await this.$connect();
  }

  // Disconnect from database on module destruction
  async onModuleDestroy() {
    await this.$disconnect();
    await pool.end();
  }
}
