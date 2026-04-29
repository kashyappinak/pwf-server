import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);
  private superAdminTenantId: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  // Get or fetch the super admin tenant ID
  private async getSuperAdminTenantId(): Promise<string | null> {
    if (this.superAdminTenantId) {
      return this.superAdminTenantId;
    }

    try {
      const email =
        process.env.SUPER_ADMIN_EMAIL ?? 'superadmin@pinakworkforce.com';
      const tenant = await this.prisma.tenant.findUnique({
        where: { email },
        select: { id: true },
      });

      if (tenant) {
        this.superAdminTenantId = tenant.id;
        return tenant.id;
      }
    } catch (error) {
      this.logger.warn('Failed to fetch super admin tenant:', error);
    }

    return null;
  }

  // Validate and get a valid tenant ID
  private async getValidTenantId(
    tenantId: string | null | undefined,
  ): Promise<string | null> {
    // Validate UUID format and verify tenant exists
    if (
      tenantId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        tenantId,
      )
    ) {
      try {
        const tenant = await this.prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { id: true },
        });
        if (tenant) {
          return tenant.id;
        }
      } catch (error) {
        this.logger.warn(`Failed to validate tenant ID ${tenantId}:`, error);
      }
    }

    // Fallback to super admin tenant if invalid
    return this.getSuperAdminTenantId();
  }

  async log(data: {
    tenantId: string | null | undefined;
    actorType: string;
    actorId: string;
    action: string;
    entity: string;
    entityId?: string;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    try {
      const validTenantId = await this.getValidTenantId(data.tenantId);

      // Skip audit logging if no valid tenant ID
      if (!validTenantId) {
        this.logger.warn(
          `Skipping audit log: No valid tenant ID available for ${data.action} on ${data.entity}`,
        );
        return;
      }

      // Create audit log entry
      await this.prisma.auditLog.create({
        data: {
          tenantId: validTenantId,
          actorType: data.actorType,
          actorId: data.actorId,
          action: data.action,
          entity: data.entity,
          entityId: data.entityId,
          metadata: data.metadata ?? {},
        },
      });
    } catch (error) {
      this.logger.error('Audit log failed:', error);
    }
  }
}
