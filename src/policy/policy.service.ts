/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import type { Response } from 'express';
import type {
  PolicyPayload,
  CreatePolicyInput,
  UpdatePolicyInput,
} from './types';
import type { PolicyFile } from './types/file.types';
import type { QueryPolicyDto } from './dto/query-policy.dto';
import type { PolicyResponseData } from './dto/policy-response.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
  type PaginatedResponse,
} from '../utils/pagination.util';
import { prismaContextService } from '../prisma/prisma-context.service';

@Injectable()
export class PolicyService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads', 'policies');
  private readonly includeTenant = {
    tenant: {
      select: {
        name: true,
      },
    },
  } as const;

  constructor(private readonly prisma: PrismaService) {
    // Ensure upload directory exists
    void this.ensureUploadDir();
  }

  /**
   * Ensure upload directory exists
   */
  private async ensureUploadDir(): Promise<void> {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
    } catch {
      // Directory might already exist, ignore error
    }
  }

  /**
   * Format date as ISO string
   */
  private formatDate(date: Date): string {
    return date.toISOString();
  }

  /**
   * Transform Prisma policy result to PolicyPayload
   */
  private toPolicyPayload(
    policy: Prisma.PolicyGetPayload<{
      include: { tenant: { select: { name: true } } };
    }>,
  ): PolicyPayload {
    return {
      id: policy.id,
      tenantId: policy.tenantId,
      title: policy.title,
      description: policy.description,
      fileName: policy.fileName,
      filePath: policy.filePath,
      fileSize: policy.fileSize,
      mimeType: policy.mimeType,
      tenantName: policy.tenant.name,
      createdAt: policy.createdAt,
      updatedAt: policy.updatedAt,
      deletedAt: policy.deletedAt,
      isDelete: policy.isDelete,
      createdBy: policy.createdBy || '',
      updatedBy: policy.updatedBy || '',
      deletedBy: policy.deletedBy || '',
    };
  }

  /**
   * Transform policy payload to response format
   */
  transformToResponse(policy: PolicyPayload): PolicyResponseData {
    return {
      id: policy.id,
      title: policy.title,
      description: policy.description,
      fileName: policy.fileName,
      filePath: policy.filePath,
      fileSize: policy.fileSize,
      mimeType: policy.mimeType,
      tenantId: policy.tenantId,
      tenantName: policy.tenantName,
      createdBy: policy.createdBy,
      updatedBy: policy.updatedBy,
      deletedBy: policy.deletedBy,
      isDelete: policy.isDelete,
      createdAt: this.formatDate(policy.createdAt),
      updatedAt: this.formatDate(policy.updatedAt),
      deletedAt: policy.deletedAt ? this.formatDate(policy.deletedAt) : null,
    };
  }

  /**
   * Transform array of policy payloads to response format
   */
  transformManyToResponse(policies: PolicyPayload[]): PolicyResponseData[] {
    return policies.map(
      (policy): PolicyResponseData => this.transformToResponse(policy),
    );
  }

  /**
   * Get all policies for tenant with filtering, sorting, and pagination
   * If tenantId is undefined, returns all policies (for superadmin)
   */
  async findAll(
    tenantId: string | undefined,
    query: QueryPolicyDto,
  ): Promise<PaginatedResponse<PolicyPayload>> {
    // Get pagination parameters
    const { skip, take, page, limit } = getPaginationParams(query);

    // Build where clause
    const where: Prisma.PolicyWhereInput = {
      isDelete: false, // Exclude soft-deleted policies
    };

    // Filter by tenant if tenantId is provided
    if (tenantId) {
      where.tenantId = tenantId;
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        {
          description: { contains: query.search, mode: 'insensitive' },
        },
      ];
    }

    // Build orderBy clause
    const orderBy: Prisma.PolicyOrderByWithRelationInput =
      query.sortBy === 'title'
        ? { title: query.sortOrder || 'asc' }
        : query.sortBy === 'updatedAt'
          ? { updatedAt: query.sortOrder || 'desc' }
          : { createdAt: query.sortOrder || 'desc' };

    // Execute queries in parallel for better performance
    const [policies, total] = await Promise.all([
      this.prisma.policy.findMany({
        where,
        orderBy,
        skip,
        take,
        include: this.includeTenant,
      }),
      this.prisma.policy.count({ where }),
    ]);

    // Transform to payload format
    const data = policies.map((policy) => this.toPolicyPayload(policy));

    return buildPaginatedResponse(data, total, page, limit);
  }

  /**
   * Get policy by ID with tenant isolation
   */
  async findOne(id: string, tenantId?: string): Promise<PolicyPayload> {
    const where: Prisma.PolicyWhereInput = {
      id,
      isDelete: false,
    };

    if (tenantId) {
      where.tenantId = tenantId;
    }

    const policy = await this.prisma.policy.findFirst({
      where,
      include: this.includeTenant,
    });

    if (!policy) {
      throw new NotFoundException('Policy not found');
    }
    return this.toPolicyPayload(policy);
  }

  /**
   * Save file to disk and return file path
   */
  async saveFile(
    file: PolicyFile,
    tenantId: string,
  ): Promise<{ filePath: string; fileName: string }> {
    // Create tenant-specific directory
    const tenantDir = path.join(this.uploadDir, tenantId);
    await fs.mkdir(tenantDir, { recursive: true });

    // Generate unique filename
    const timestamp = Date.now();
    const originalName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const fileName = `${timestamp}_${originalName}`;
    const filePath = path.join(tenantDir, fileName);

    // Save file
    await fs.writeFile(filePath, file.buffer);

    return {
      filePath: path.relative(process.cwd(), filePath),
      fileName: file.originalname,
    };
  }

  /**
   * Delete file from disk
   */
  private async deleteFile(filePath: string): Promise<void> {
    try {
      const fullPath = path.join(process.cwd(), filePath);
      await fs.unlink(fullPath);
    } catch {
      // File might not exist, ignore error
    }
  }

  /**
   * Create new policy
   */
  async create(
    data: CreatePolicyInput,
    tenantId: string,
  ): Promise<PolicyPayload> {
    // Verify tenant exists
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const currentUserId = prismaContextService.getUserId();

    const policy = await this.prisma.policy.create({
      data: {
        tenantId,
        title: data.title,
        description: data.description || null,
        fileName: data.fileName,
        filePath: data.filePath,
        fileSize: data.fileSize,
        mimeType: data.mimeType,
        ...(currentUserId && { createdBy: currentUserId }),
      },
      include: this.includeTenant,
    });

    return this.toPolicyPayload(policy);
  }

  /**
   * Update policy
   */
  async update(
    id: string,
    data: UpdatePolicyInput,
    tenantId: string | undefined,
    file?: PolicyFile,
  ): Promise<PolicyPayload> {
    // Check if policy exists and belongs to tenant (if tenantId provided)
    const whereClause: Prisma.PolicyWhereInput = {
      id,
      isDelete: false,
    };
    if (tenantId) {
      whereClause.tenantId = tenantId;
    }

    const existingPolicy = await this.prisma.policy.findFirst({
      where: whereClause,
    });

    if (!existingPolicy) {
      throw new NotFoundException('Policy not found');
    }

    const currentUserId = prismaContextService.getUserId();

    // Build update data object
    const updateData: Prisma.PolicyUpdateInput = {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && {
        description: data.description || null,
      }),
      ...(currentUserId && { updatedBy: currentUserId }),
    };

    // Handle file update
    if (file) {
      await this.deleteFile(existingPolicy.filePath);
      const fileTenantId = tenantId || existingPolicy.tenantId;
      const fileInfo = await this.saveFile(file, fileTenantId);
      Object.assign(updateData, {
        fileName: fileInfo.fileName,
        filePath: fileInfo.filePath,
        fileSize: file.size,
        mimeType: file.mimetype,
      });
    } else {
      Object.assign(updateData, {
        ...(data.fileName !== undefined && { fileName: data.fileName }),
        ...(data.filePath !== undefined && { filePath: data.filePath }),
        ...(data.fileSize !== undefined && { fileSize: data.fileSize }),
        ...(data.mimeType !== undefined && { mimeType: data.mimeType }),
      });
    }

    const policy = await this.prisma.policy.update({
      where: { id },
      data: updateData,
      include: this.includeTenant,
    });

    return this.toPolicyPayload(policy);
  }

  /**
   * Soft delete policy
   */
  async remove(
    id: string,
    tenantId: string | undefined,
    currentUserId: string,
  ): Promise<PolicyPayload> {
    // Verify policy exists and is not deleted (this will throw if not found)
    await this.findOne(id, tenantId);

    return this.prisma.$transaction(async (tx) => {
      try {
        const updatedPolicy = await tx.policy.update({
          where: {
            id,
            isDelete: false,
          },
          data: {
            isDelete: true,
            deletedAt: new Date(),
            deletedBy: currentUserId,
            updatedAt: new Date(),
          },
          include: this.includeTenant,
        });

        return this.toPolicyPayload(updatedPolicy);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new BadRequestException(
            'Failed to soft delete policy - policy may already be deleted',
          );
        }
        throw error;
      }
    });
  }

  /**
   * Get file path from tenantId and filename
   */
  async getFilePath(
    tenantId: string,
    filename: string,
  ): Promise<string | null> {
    try {
      const filePath = path.join(this.uploadDir, tenantId, filename);
      const fullPath = path.join(process.cwd(), filePath);

      // Check if file exists
      await fs.access(fullPath);

      return filePath;
    } catch {
      return null;
    }
  }

  /**
   * Find policy by file path
   */
  async findPolicyByFilePath(filePath: string): Promise<PolicyPayload | null> {
    const policy = await this.prisma.policy.findFirst({
      where: {
        filePath,
        isDelete: false,
      },
      include: this.includeTenant,
    });

    if (!policy) {
      return null;
    }

    return this.toPolicyPayload(policy);
  }

  /**
   * Find policy by filePath with tenant filtering and path normalization
   * Handles different path separator formats (/, \)
   */
  async findPolicyByFilePathWithTenant(
    filePath: string,
    tenantId: string,
  ): Promise<PolicyPayload | null> {
    const normalizePath = (p: string) => p.replace(/\\/g, '/');
    const normalizedInput = normalizePath(filePath);

    // Try exact match first
    let policy = await this.prisma.policy.findFirst({
      where: {
        filePath,
        tenantId,
        isDelete: false,
      },
      include: this.includeTenant,
    });

    // If not found, try with normalized paths
    if (!policy) {
      const policies = await this.prisma.policy.findMany({
        where: {
          tenantId,
          isDelete: false,
        },
        include: this.includeTenant,
      });

      policy =
        policies.find((p) => normalizePath(p.filePath) === normalizedInput) ||
        null;
    }

    return policy ? this.toPolicyPayload(policy) : null;
  }

  /**
   * Find policy by fileName and tenantId
   */
  async findPolicyByFileName(
    fileName: string,
    tenantId: string,
  ): Promise<PolicyPayload | null> {
    const policy = await this.prisma.policy.findFirst({
      where: {
        fileName,
        tenantId,
        isDelete: false,
      },
      include: this.includeTenant,
    });

    if (!policy) {
      return null;
    }

    return this.toPolicyPayload(policy);
  }

  /**
   * Serve file to client
   */
  async serveFile(
    filePath: string,
    mimeType: string,
    res: Response,
  ): Promise<void> {
    const fullPath = path.join(process.cwd(), filePath);

    try {
      // Read file
      const fileBuffer = await fs.readFile(fullPath);

      // Set headers
      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${path.basename(filePath)}"`,
      );
      res.setHeader('Content-Length', fileBuffer.length.toString());

      // Send file
      res.send(fileBuffer);
    } catch {
      throw new NotFoundException('File not found');
    }
  }
}
