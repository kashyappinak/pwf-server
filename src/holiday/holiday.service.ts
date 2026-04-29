import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type {
  HolidayPayload,
  CreateHolidayInput,
  UpdateHolidayInput,
} from './types';
import type { QueryHolidayDto } from './dto/query-holiday.dto';
import type { HolidayResponseData } from './dto/holiday-response.dto';
import { SoftDeleteHolidayDto } from './dto/soft-delete-holiday.dto';
import {
  getPaginationParams,
  buildPaginatedResponse,
  type PaginatedResponse,
} from '../utils/pagination.util';
import { prismaContextService } from '../prisma/prisma-context.service';

@Injectable()
export class HolidayService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Format date as YYYY-MM-DD
   */
  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Transform holiday payload to response format
   */
  transformToResponse(holiday: HolidayPayload): HolidayResponseData {
    return {
      id: holiday.id,
      name: holiday.name,
      date: this.formatDate(holiday.date),
      isTentative: holiday.isTentative,
      tenantId: holiday.tenantId,
    };
  }

  /**
   * Transform array of holiday payloads to response format
   */
  transformManyToResponse(holidays: HolidayPayload[]): HolidayResponseData[] {
    return holidays.map(
      (holiday): HolidayResponseData => this.transformToResponse(holiday),
    );
  }

  /**
   * Get all holidays for tenant with filtering, sorting, and pagination
   */
  async findAll(
    tenantId: string,
    query: QueryHolidayDto,
  ): Promise<PaginatedResponse<HolidayPayload>> {
    // Get pagination parameters
    const { skip, take, page, limit } = getPaginationParams(query);

    // Build where clause
    const where: Prisma.HolidayWhereInput = {
      tenantId,
      isDelete: false, // Exclude soft-deleted holidays
    };

    if (query.startDate) {
      where.date = {
        gte: query.startDate,
      };
    }

    // Build orderBy clause
    const orderBy: Prisma.HolidayOrderByWithRelationInput = {};
    if (query.sortBy === 'date') {
      orderBy.date = query.sortOrder || 'asc';
    } else if (query.sortBy === 'name') {
      orderBy.name = query.sortOrder || 'asc';
    } else if (query.sortBy === 'createdAt') {
      orderBy.createdAt = query.sortOrder || 'asc';
    } else {
      orderBy.date = 'asc'; // Default
    }

    // Execute queries in parallel for better performance
    const [holidays, total] = await Promise.all([
      this.prisma.holiday.findMany({
        where,
        orderBy,
        skip,
        take,
      }),
      this.prisma.holiday.count({ where }),
    ]);

    // Transform to payload format
    const data = holidays.map(
      (holiday): HolidayPayload => ({
        id: holiday.id,
        tenantId: holiday.tenantId,
        name: holiday.name,
        date: holiday.date,
        isTentative: holiday.isTentative,
        createdAt: holiday.createdAt,
        updatedAt: holiday.updatedAt,
      }),
    );

    return buildPaginatedResponse(data, total, page, limit);
  }

  /**
   * Get holiday by ID with tenant isolation
   */
  async findOne(id: string, tenantId: string): Promise<HolidayPayload> {
    const holiday = await this.prisma.holiday.findFirst({
      where: {
        id,
        tenantId, // Use findFirst with tenantId for better security and performance
        isDelete: false, // Exclude soft-deleted holidays
      },
    });

    if (!holiday) {
      throw new NotFoundException('Holiday not found');
    }

    return {
      id: holiday.id,
      tenantId: holiday.tenantId,
      name: holiday.name,
      date: holiday.date,
      isTentative: holiday.isTentative,
      createdAt: holiday.createdAt,
      updatedAt: holiday.updatedAt,
    };
  }

  /**
   * Create new holiday
   */
  async create(
    data: CreateHolidayInput,
    tenantId: string,
  ): Promise<HolidayPayload> {
    // Verify tenant exists (optional check - can be removed if tenantId is always valid)
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true }, // Only select id for better performance
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const currentUserId = prismaContextService.getUserId();

    const holiday = await this.prisma.holiday.create({
      data: {
        tenantId,
        name: data.name,
        date: data.date,
        isTentative: data.isTentative ?? false,
        ...(currentUserId && { createdBy: currentUserId }),
      },
    });

    return {
      id: holiday.id,
      tenantId: holiday.tenantId,
      name: holiday.name,
      date: holiday.date,
      isTentative: holiday.isTentative,
      createdAt: holiday.createdAt,
      updatedAt: holiday.updatedAt,
    };
  }

  /**
   * Update holiday
   */
  async update(
    id: string,
    data: UpdateHolidayInput,
    tenantId: string,
  ): Promise<HolidayPayload> {
    // Check if holiday exists and belongs to tenant
    const existingHoliday = await this.prisma.holiday.findFirst({
      where: {
        id,
        tenantId, // Use findFirst with tenantId for better security
        isDelete: false, // Exclude soft-deleted holidays
      },
    });

    if (!existingHoliday) {
      throw new NotFoundException('Holiday not found');
    }

    const currentUserId = prismaContextService.getUserId();

    // Build update data object (only include provided fields)
    const updateData: Prisma.HolidayUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.date !== undefined) updateData.date = data.date;
    if (data.isTentative !== undefined)
      updateData.isTentative = data.isTentative;

    if (currentUserId) {
      updateData.updatedBy = currentUserId;
    }

    const holiday = await this.prisma.holiday.update({
      where: { id },
      data: updateData,
    });

    return {
      id: holiday.id,
      tenantId: holiday.tenantId,
      name: holiday.name,
      date: holiday.date,
      isTentative: holiday.isTentative,
      createdAt: holiday.createdAt,
      updatedAt: holiday.updatedAt,
    };
  }

  /**
   * Soft delete holiday
   */
  async remove(
    id: string,
    data: SoftDeleteHolidayDto,
    tenantId: string,
    currentUserId: string,
  ): Promise<HolidayPayload> {
    // Verify holiday exists and is not deleted
    await this.findOne(id, tenantId);

    const deletedAt = data.deletedAt ? new Date(data.deletedAt) : new Date();

    return this.prisma.$transaction(async (tx) => {
      try {
        const updatedHoliday = await tx.holiday.update({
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

        return {
          id: updatedHoliday.id,
          tenantId: updatedHoliday.tenantId,
          name: updatedHoliday.name,
          date: updatedHoliday.date,
          isTentative: updatedHoliday.isTentative,
          createdAt: updatedHoliday.createdAt,
          updatedAt: updatedHoliday.updatedAt,
        };
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2025'
        ) {
          throw new BadRequestException(
            'Failed to soft delete holiday - holiday may already be deleted',
          );
        }
        throw error;
      }
    });
  }
}
