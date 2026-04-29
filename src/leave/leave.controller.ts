/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { LeaveService } from './leave.service';
import { createLeaveBalanceSchema } from './dto/create-leave-balance.dto';
import type { CreateLeaveBalanceDto } from './dto/create-leave-balance.dto';
import { updateLeaveBalanceSchema } from './dto/update-leave-balance.dto';
import type { UpdateLeaveBalanceDto } from './dto/update-leave-balance.dto';
import { createLeaveSchema } from './dto/create-leave.dto';
import type { CreateLeaveDto } from './dto/create-leave.dto';
import { updateLeaveStatusSchema } from './dto/update-leave-status.dto';
import type { UpdateLeaveStatusDto } from './dto/update-leave-status.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { ROLES, ACTIONS, RESOURCES, LEAVE_MESSAGES } from '../constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import { PermissionsService } from '../permissions/permissions.service';
import { LeaveStatus, LeaveType } from '@prisma/client';
import { prismaContextService } from '../prisma/prisma-context.service';
import type {
  SingleLeaveBalanceResponse,
  MultipleLeaveBalancesResponse,
  CurrentBalanceResponse,
} from './dto/leave-balance-response.dto';
import type {
  SingleLeaveResponse,
  MultipleLeavesResponse,
} from './dto/leave-response.dto';

@Controller('leaves')
@UseGuards(JwtAuthGuard)
export class LeaveController {
  constructor(
    private readonly leaveService: LeaveService,
    private readonly permissionsService: PermissionsService,
  ) {}

  // Get all leave balances with tenant filtering
  @Get('balances')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.READ })
  async findAllLeaveBalances(
    @Query('userId') userId?: string,
    @GetUser() user?: UserPayload,
  ): Promise<MultipleLeaveBalancesResponse> {
    if (!user) {
      throw new ForbiddenException(LEAVE_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    // Admin/HR see all, others see only their own
    const targetUserId =
      userId || (this.hasAdminRole(user?.roles || []) ? undefined : user?.id);
    const tenantId = this.hasAdminRole(user?.roles || [])
      ? undefined
      : user.tenantId;

    const leaveBalances = await this.leaveService.findAllLeaveBalances(
      tenantId,
      targetUserId,
    );
    const transformedData =
      this.leaveService.transformLeaveBalancesToResponse(leaveBalances);

    const response: MultipleLeaveBalancesResponse = {
      success: true,
      data: transformedData,
    };
    return response;
  }

  // Get leave balance by ID
  @Get('balances/:id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.READ })
  async findLeaveBalanceById(
    @Param('id') id: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveBalanceResponse> {
    const leaveBalance = await this.leaveService.findLeaveBalanceById(
      id,
      user.tenantId,
    );

    const response: SingleLeaveBalanceResponse = {
      success: true,
      data: this.leaveService.transformLeaveBalanceToResponse(leaveBalance),
    };
    return response;
  }

  // Create leave balance
  @Post('balances')
  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles(ROLES.SUPER_ADMIN, ROLES.TENANT_ADMIN, ROLES.ADMIN, ROLES.HR)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.CREATE })
  async createLeaveBalance(
    @Body(new ZodValidationPipe(createLeaveBalanceSchema))
    data: CreateLeaveBalanceDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveBalanceResponse> {
    const isSuperAdmin = user.roles.includes(ROLES.SUPER_ADMIN);
    const leaveBalance = await this.leaveService.createLeaveBalance(
      {
        userId: data.userId,
        leaveType: data.leaveType,
        totalBalance: data.totalBalance,
      },
      user.tenantId,
      isSuperAdmin,
    );

    const response: SingleLeaveBalanceResponse = {
      success: true,
      data: this.leaveService.transformLeaveBalanceToResponse(leaveBalance),
    };
    return response;
  }

  // Update leave balance
  @Patch('balances/:id')
  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles(ROLES.SUPER_ADMIN, ROLES.TENANT_ADMIN, ROLES.ADMIN, ROLES.HR)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.UPDATE })
  async updateLeaveBalance(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLeaveBalanceSchema))
    data: UpdateLeaveBalanceDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveBalanceResponse> {
    const leaveBalance = await this.leaveService.updateLeaveBalance(
      id,
      {
        totalBalance: data.totalBalance,
      },
      user.tenantId,
    );

    const response: SingleLeaveBalanceResponse = {
      success: true,
      data: this.leaveService.transformLeaveBalanceToResponse(leaveBalance),
    };
    return response;
  }

  // Delete leave balance
  @Delete('balances/:id')
  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles(ROLES.SUPER_ADMIN, ROLES.TENANT_ADMIN, ROLES.ADMIN, ROLES.HR)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.DELETE })
  async removeLeaveBalance(
    @Param('id') id: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveBalanceResponse> {
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      const leaveBalance = await this.leaveService.removeLeaveBalance(
        id,
        user.tenantId,
      );

      const response: SingleLeaveBalanceResponse = {
        success: true,
        data: this.leaveService.transformLeaveBalanceToResponse(leaveBalance),
      };
      return response;
    });
  }

  // Get current available balance for user
  @Get('balances/user/:userId/current')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE_BALANCE, action: ACTIONS.READ })
  async getCurrentBalance(
    @Param('userId') userId: string,
    @Query('leaveType') leaveType: string,
    @GetUser() user?: UserPayload,
  ): Promise<CurrentBalanceResponse> {
    if (!user) {
      throw new ForbiddenException(LEAVE_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    // Users can only check their own balance unless admin/HR
    if (userId !== user?.id && !this.hasAdminRole(user?.roles || [])) {
      throw new ForbiddenException(LEAVE_MESSAGES.UNAUTHORIZED_TO_VIEW_BALANCE);
    }

    if (!leaveType) {
      throw new BadRequestException(LEAVE_MESSAGES.LEAVE_TYPE_REQUIRED);
    }

    const availableBalance = await this.leaveService.getCurrentAvailableBalance(
      userId,
      leaveType as LeaveType,
    );

    const response: CurrentBalanceResponse = {
      success: true,
      data: {
        userId,
        leaveType: leaveType as LeaveType,
        availableBalance: Number(availableBalance),
      },
    };
    return response;
  }

  // Get all leaves with tenant filtering (filtered by team hierarchy)
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE, action: ACTIONS.READ })
  async findAllLeaves(
    @Query('userId') userId?: string,
    @Query('status') status?: LeaveStatus,
    @GetUser() user?: UserPayload,
  ): Promise<MultipleLeavesResponse> {
    if (!user) {
      throw new ForbiddenException(LEAVE_MESSAGES.AUTHENTICATION_REQUIRED);
    }

    // Get all leaves in tenant (with optional userId and status filters)
    // We'll filter by team hierarchy after fetching
    const allLeaves = await this.leaveService.findAllLeaves(
      user.tenantId,
      userId, // Optional filter - but we'll still apply team hierarchy filtering
      status,
    );

    // Filter leaves based on team hierarchy visibility
    // Users can see: their own leaves, leaves they can approve, or all if HR/Admin
    const filteredLeaves =
      await this.leaveService.filterLeavesByTeamHierarchy(
        allLeaves,
        user.id,
        user.tenantId,
      );

    const transformedData =
      this.leaveService.transformLeavesToResponse(filteredLeaves);

    const response: MultipleLeavesResponse = {
      success: true,
      data: transformedData,
    };
    return response;
  }

  // Get leave by ID
  @Get(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE, action: ACTIONS.READ })
  async findLeaveById(
    @Param('id') id: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveResponse> {
    const leave = await this.leaveService.findLeaveById(id, user.tenantId);

    const response: SingleLeaveResponse = {
      success: true,
      data: this.leaveService.transformLeaveToResponse(leave),
    };
    return response;
  }

  // Create leave application
  @Post()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE, action: ACTIONS.CREATE })
  async createLeave(
    @Body(new ZodValidationPipe(createLeaveSchema)) data: CreateLeaveDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveResponse> {
    // Only admins can apply for others
    if (data.userId && data.userId !== user.id) {
      if (!this.hasAdminRole(user?.roles || [])) {
        throw new ForbiddenException(LEAVE_MESSAGES.CAN_ONLY_APPLY_FOR_SELF);
      }
    }

    const leave = await this.leaveService.createLeave(
      {
        userId: data.userId,
        leaveType: data.leaveType,
        startDate: data.startDate,
        endDate: data.endDate,
        reason: data.reason,
      },
      user.id,
      user.tenantId,
    );

    const response: SingleLeaveResponse = {
      success: true,
      data: this.leaveService.transformLeaveToResponse(leave),
    };
    return response;
  }

  // Update leave status (approve/reject)
  @Patch(':id/status')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.LEAVE, action: 'approve' })
  async updateLeaveStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLeaveStatusSchema))
    data: UpdateLeaveStatusDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleLeaveResponse> {
    const leave = await this.leaveService.updateLeaveStatus(
      id,
      {
        status: data.status,
        rejectedReason: data.rejectedReason,
      },
      user.id,
      user.tenantId,
      user.roles,
    );

    const response: SingleLeaveResponse = {
      success: true,
      data: this.leaveService.transformLeaveToResponse(leave),
    };
    return response;
  }

  // Check if user has admin role
  private hasAdminRole(roles: string[]): boolean {
    const adminRoles: string[] = [
      ROLES.SUPER_ADMIN,
      ROLES.TENANT_ADMIN,
      ROLES.ADMIN,
      ROLES.HR,
    ];
    return roles.some((role) => adminRoles.includes(role));
  }
}
