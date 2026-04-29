import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  // Create audit log entry
  async log(data: Prisma.AuditLogCreateInput): Promise<void> {
    await this.prisma.auditLog.create({ data });
  }
}
