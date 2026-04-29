import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { HolidayService } from './holiday.service';
import { createHolidaySchema } from './dto/create-holiday.dto';
import type { CreateHolidayDto } from './dto/create-holiday.dto';
import { updateHolidaySchema } from './dto/update-holiday.dto';
import type { UpdateHolidayDto } from './dto/update-holiday.dto';
import { queryHolidaySchema } from './dto/query-holiday.dto';
import type { QueryHolidayDto } from './dto/query-holiday.dto';
import { softDeleteHolidaySchema } from './dto/soft-delete-holiday.dto';
import type { SoftDeleteHolidayDto } from './dto/soft-delete-holiday.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import { ACTIONS, RESOURCES } from '../constants';
import type {
  SingleHolidayResponse,
  PaginatedHolidaysResponse,
} from './dto/holiday-response.dto';
import { buildPaginatedApiResponse } from '../utils/pagination.util';
import { prismaContextService } from '../prisma/prisma-context.service';

@Controller('holidays')
@UseGuards(JwtAuthGuard)
export class HolidayController {
  constructor(private readonly holidayService: HolidayService) {}

  // Get all holidays for tenant with filtering, sorting, and pagination
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.HOLIDAY, action: ACTIONS.READ })
  async findAll(
    @Query(new ZodValidationPipe(queryHolidaySchema)) query: QueryHolidayDto,
    @GetUser() user?: UserPayload,
  ): Promise<PaginatedHolidaysResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const result = await this.holidayService.findAll(user.tenantId, query);
    const transformedData = this.holidayService.transformManyToResponse(
      result.data,
    );

    return buildPaginatedApiResponse(
      transformedData,
      result.meta.total,
      result.meta.page,
      result.meta.limit,
    );
  }

  // Get holiday by ID
  @Get(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.HOLIDAY, action: ACTIONS.READ })
  async findOne(
    @Param('id') id: string,
    @GetUser() user?: UserPayload,
  ): Promise<SingleHolidayResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const holiday = await this.holidayService.findOne(id, user.tenantId);
    const response: SingleHolidayResponse = {
      success: true,
      data: this.holidayService.transformToResponse(holiday),
    };
    return response;
  }

  // Create new holiday
  @Post()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.HOLIDAY, action: ACTIONS.CREATE })
  async create(
    @Body(new ZodValidationPipe(createHolidaySchema)) data: CreateHolidayDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleHolidayResponse> {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const holiday = await this.holidayService.create(
        {
          name: data.name,
          date: data.date,
          isTentative: data.isTentative,
        },
        user.tenantId,
      );

      const response: SingleHolidayResponse = {
        success: true,
        data: this.holidayService.transformToResponse(holiday),
      };
      return response;
    });
  }

  // Update holiday
  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.HOLIDAY, action: ACTIONS.UPDATE })
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateHolidaySchema)) data: UpdateHolidayDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleHolidayResponse> {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const holiday = await this.holidayService.update(
        id,
        {
          name: data.name,
          date: data.date,
          isTentative: data.isTentative,
        },
        user.tenantId,
      );

      const response: SingleHolidayResponse = {
        success: true,
        data: this.holidayService.transformToResponse(holiday),
      };
      return response;
    });
  }

  // Soft delete holiday (sets isDelete: true)
  @Patch(':id/delete')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.HOLIDAY, action: ACTIONS.DELETE })
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(softDeleteHolidaySchema))
    data: SoftDeleteHolidayDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleHolidayResponse> {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const holiday = await this.holidayService.remove(
        id,
        data,
        user.tenantId,
        user.id,
      );
      const response: SingleHolidayResponse = {
        success: true,
        data: this.holidayService.transformToResponse(holiday),
      };
      return response;
    });
  }
}
