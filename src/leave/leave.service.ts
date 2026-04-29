/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, LeaveType, LeaveStatus, PrismaClient } from '@prisma/client';
import { ROLE_HIERARCHY, ROLES } from '../constants/roles.constants';
import { TeamAuthorizationService } from '../team/team-authorization.service';
import { PermissionsService } from '../permissions/permissions.service';
import { RESOURCES, ACTIONS } from '../constants';
import type {
  LeaveBalancePayload,
  LeavePayload,
  CreateLeaveBalanceInput,
  UpdateLeaveBalanceInput,
  CreateLeaveInput,
  UpdateLeaveStatusInput,
} from './types';
import type { LeaveBalanceResponseData } from './dto/leave-balance-response.dto';
import type { LeaveResponseData } from './dto/leave-response.dto';

type TransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

@Injectable()
export class LeaveService {
  // Reusable user select for leave balance queries
  private readonly userSelect = {
    id: true,
    name: true,
    email: true,
    tenantId: true,
  };

  constructor(
    private readonly prisma: PrismaService,
    private readonly teamAuthorizationService: TeamAuthorizationService,
    private readonly permissionsService: PermissionsService,
  ) {}

  /**
   * Format date as ISO string
   */
  private formatDate(date: Date): string {
    return date.toISOString();
  }

  /**
   * Transform leave balance payload to response format
   */
  transformLeaveBalanceToResponse(
    leaveBalance: LeaveBalancePayload,
  ): LeaveBalanceResponseData {
    return {
      id: leaveBalance.id,
      tenantId: leaveBalance.tenantId,
      userId: leaveBalance.userId,
      leaveType: leaveBalance.leaveType,
      totalBalance: Number(leaveBalance.totalBalance),
      approvedBalance: Number(leaveBalance.approvedBalance),
      pendingBalance: Number(leaveBalance.pendingBalance),
      createdAt: this.formatDate(leaveBalance.createdAt),
      updatedAt: this.formatDate(leaveBalance.updatedAt),
      user: {
        id: leaveBalance.user.id,
        name: leaveBalance.user.name,
        email: leaveBalance.user.email,
        tenantId: leaveBalance.user.tenantId,
      },
    };
  }

  /**
   * Transform array of leave balance payloads to response format
   */
  transformLeaveBalancesToResponse(
    leaveBalances: LeaveBalancePayload[],
  ): LeaveBalanceResponseData[] {
    return leaveBalances.map((leaveBalance) =>
      this.transformLeaveBalanceToResponse(leaveBalance),
    );
  }

  /**
   * Transform leave payload to response format
   */
  transformLeaveToResponse(leave: LeavePayload): LeaveResponseData {
    return {
      id: leave.id,
      tenantId: leave.tenantId,
      userId: leave.userId,
      leaveType: leave.leaveType,
      startDate: this.formatDate(leave.startDate),
      endDate: this.formatDate(leave.endDate),
      days: Number(leave.days),
      reason: leave.reason,
      status: leave.status,
      approvedBy: leave.approvedBy,
      approvedAt: leave.approvedAt ? this.formatDate(leave.approvedAt) : null,
      rejectedReason: leave.rejectedReason,
      createdAt: this.formatDate(leave.createdAt),
      updatedAt: this.formatDate(leave.updatedAt),
      user: {
        id: leave.user.id,
        name: leave.user.name,
        email: leave.user.email,
        tenantId: leave.user.tenantId,
      },
    };
  }

  /**
   * Transform array of leave payloads to response format
   */
  transformLeavesToResponse(leaves: LeavePayload[]): LeaveResponseData[] {
    return leaves.map((leave) => this.transformLeaveToResponse(leave));
  }

  /**
   * Get all leave balances with optional filters
   */
  async findAllLeaveBalances(
    tenantId?: string,
    userId?: string,
  ): Promise<LeaveBalancePayload[]> {
    const where: Prisma.LeaveBalanceWhereInput = {};
    if (tenantId) where.tenantId = tenantId;
    if (userId) where.userId = userId;

    const leaveBalances = await this.prisma.leaveBalance.findMany({
      where,
      include: {
        user: {
          select: this.userSelect,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return leaveBalances.map(
      (leaveBalance): LeaveBalancePayload => ({
        id: leaveBalance.id,
        tenantId: leaveBalance.tenantId,
        userId: leaveBalance.userId,
        leaveType: leaveBalance.leaveType,
        totalBalance: leaveBalance.totalBalance,
        approvedBalance: leaveBalance.approvedBalance,
        pendingBalance: leaveBalance.pendingBalance,
        createdAt: leaveBalance.createdAt,
        updatedAt: leaveBalance.updatedAt,
        user: {
          id: leaveBalance.user.id,
          name: leaveBalance.user.name,
          email: leaveBalance.user.email,
          tenantId: leaveBalance.user.tenantId,
        },
      }),
    );
  }

  /**
   * Get leave balance by ID with tenant isolation
   */
  async findLeaveBalanceById(
    id: string,
    tenantId?: string,
  ): Promise<LeaveBalancePayload> {
    const leaveBalance = await this.prisma.leaveBalance.findFirst({
      where: {
        id,
        ...(tenantId && { tenantId }),
        isDelete: false,
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    if (!leaveBalance) {
      throw new NotFoundException('Leave balance not found');
    }

    return {
      id: leaveBalance.id,
      tenantId: leaveBalance.tenantId,
      userId: leaveBalance.userId,
      leaveType: leaveBalance.leaveType,
      totalBalance: leaveBalance.totalBalance,
      approvedBalance: leaveBalance.approvedBalance,
      pendingBalance: leaveBalance.pendingBalance,
      createdAt: leaveBalance.createdAt,
      updatedAt: leaveBalance.updatedAt,
      user: {
        id: leaveBalance.user.id,
        name: leaveBalance.user.name,
        email: leaveBalance.user.email,
        tenantId: leaveBalance.user.tenantId,
      },
    };
  }

  // Find leave balance by user and type
  findLeaveBalanceByUserAndType(
    userId: string,
    leaveType: LeaveType,
  ): Promise<LeaveBalancePayload | null> {
    return this.prisma.leaveBalance.findUnique({
      where: {
        userId_leaveType: {
          userId,
          leaveType,
        },
      },
    });
  }

  // Calculate current available balance for user and leave type
  async getCurrentAvailableBalance(
    userId: string,
    leaveType: LeaveType,
  ): Promise<Prisma.Decimal> {
    const leaveBalance = await this.findLeaveBalanceByUserAndType(
      userId,
      leaveType,
    );

    if (!leaveBalance) {
      return new Prisma.Decimal(0);
    }

    // Calculate available balance: total - approved - pending
    const available = new Prisma.Decimal(leaveBalance.totalBalance)
      .minus(leaveBalance.approvedBalance)
      .minus(leaveBalance.pendingBalance);

    return available.gte(0) ? available : new Prisma.Decimal(0);
  }

  /**
   * Create or update leave balance for user (upsert)
   */
  async createLeaveBalance(
    data: CreateLeaveBalanceInput,
    authenticatedUserTenantId: string,
    isSuperAdmin: boolean = false,
  ): Promise<LeaveBalancePayload> {
    // First, find the target user by ID to get their actual tenantId
    const user = await this.prisma.user.findUnique({
      where: {
        id: data.userId,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Verify tenant access: user must belong to same tenant OR authenticated user must be super admin
    if (!isSuperAdmin && user.tenantId !== authenticatedUserTenantId) {
      throw new NotFoundException('User not found');
    }

    // Check if leave balance already exists for this user and tenant
    const existing = await this.prisma.leaveBalance.findFirst({
      where: {
        userId: data.userId,
        leaveType: data.leaveType,
        tenantId: user.tenantId,
      },
    });

    // If exists, update the total balance (upsert behavior)
    if (existing) {
      // Validate total balance is not less than used balance
      const newTotal = new Prisma.Decimal(data.totalBalance);
      const usedBalance = new Prisma.Decimal(existing.approvedBalance).plus(
        existing.pendingBalance,
      );

      if (newTotal.lt(usedBalance)) {
        throw new BadRequestException(
          `Total balance cannot be less than used balance (${usedBalance.toString()})`,
        );
      }

      // Update existing balance
      const updated = await this.prisma.leaveBalance.update({
        where: { id: existing.id },
        data: {
          totalBalance: newTotal,
        },
        include: {
          user: {
            select: this.userSelect,
          },
        },
      });

      return {
        id: updated.id,
        tenantId: updated.tenantId,
        userId: updated.userId,
        leaveType: updated.leaveType,
        totalBalance: updated.totalBalance,
        approvedBalance: updated.approvedBalance,
        pendingBalance: updated.pendingBalance,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
        user: {
          id: updated.user.id,
          name: updated.user.name,
          email: updated.user.email,
          tenantId: updated.user.tenantId,
        },
      };
    }

    // Create new leave balance with initial values
    const leaveBalance = await this.prisma.leaveBalance.create({
      data: {
        tenantId: user.tenantId,
        userId: data.userId,
        leaveType: data.leaveType,
        totalBalance: new Prisma.Decimal(data.totalBalance),
        approvedBalance: new Prisma.Decimal(0),
        pendingBalance: new Prisma.Decimal(0),
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    return {
      id: leaveBalance.id,
      tenantId: leaveBalance.tenantId,
      userId: leaveBalance.userId,
      leaveType: leaveBalance.leaveType,
      totalBalance: leaveBalance.totalBalance,
      approvedBalance: leaveBalance.approvedBalance,
      pendingBalance: leaveBalance.pendingBalance,
      createdAt: leaveBalance.createdAt,
      updatedAt: leaveBalance.updatedAt,
      user: {
        id: leaveBalance.user.id,
        name: leaveBalance.user.name,
        email: leaveBalance.user.email,
        tenantId: leaveBalance.user.tenantId,
      },
    };
  }

  /**
   * Update leave balance
   */
  async updateLeaveBalance(
    id: string,
    data: UpdateLeaveBalanceInput,
    tenantId: string,
  ): Promise<LeaveBalancePayload> {
    const leaveBalance = await this.findLeaveBalanceById(id, tenantId);

    // Validate total balance is not less than used balance
    if (data.totalBalance !== undefined) {
      const newTotal = new Prisma.Decimal(data.totalBalance);
      const usedBalance = new Prisma.Decimal(leaveBalance.approvedBalance).plus(
        leaveBalance.pendingBalance,
      );

      if (newTotal.lt(usedBalance)) {
        throw new BadRequestException(
          `Total balance cannot be less than used balance (${usedBalance.toString()})`,
        );
      }

      // Update total balance
      await this.prisma.leaveBalance.update({
        where: { id },
        data: {
          totalBalance: newTotal,
        },
      });
    }

    // Recalculate balance from actual leave records for consistency
    return this.recalculateLeaveBalance(
      leaveBalance.userId,
      leaveBalance.leaveType,
    );
  }

  /**
   * Delete leave balance
   */
  async removeLeaveBalance(
    id: string,
    tenantId: string,
  ): Promise<LeaveBalancePayload> {
    // Check if leave balance exists and is not already soft-deleted
    const leaveBalance = await this.prisma.leaveBalance.findFirst({
      where: {
        id,
        tenantId,
        isDelete: false,
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    if (!leaveBalance) {
      throw new NotFoundException('Leave balance not found');
    }

    const deleted = await this.prisma.leaveBalance.delete({ where: { id } });

    return {
      id: deleted.id,
      tenantId: deleted.tenantId,
      userId: deleted.userId,
      leaveType: deleted.leaveType,
      totalBalance: deleted.totalBalance,
      approvedBalance: deleted.approvedBalance,
      pendingBalance: deleted.pendingBalance,
      createdAt: deleted.createdAt,
      updatedAt: deleted.updatedAt,
      user: {
        id: leaveBalance.user.id,
        name: leaveBalance.user.name,
        email: leaveBalance.user.email,
        tenantId: leaveBalance.user.tenantId,
      },
    };
  }

  /**
   * Get all leaves with optional filters
   */
  async findAllLeaves(
    tenantId?: string,
    userId?: string,
    status?: LeaveStatus,
  ): Promise<LeavePayload[]> {
    const where: Prisma.LeaveWhereInput = {};
    if (tenantId) where.tenantId = tenantId;
    if (userId) where.userId = userId;
    if (status) where.status = status;

    const leaves = await this.prisma.leave.findMany({
      where,
      include: {
        user: {
          select: this.userSelect,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return leaves.map(
      (leave): LeavePayload => ({
        id: leave.id,
        tenantId: leave.tenantId,
        userId: leave.userId,
        leaveType: leave.leaveType,
        startDate: leave.startDate,
        endDate: leave.endDate,
        days: leave.days,
        reason: leave.reason,
        status: leave.status,
        approvedBy: leave.approvedBy,
        approvedAt: leave.approvedAt,
        rejectedReason: leave.rejectedReason,
        createdAt: leave.createdAt,
        updatedAt: leave.updatedAt,
        user: {
          id: leave.user.id,
          name: leave.user.name,
          email: leave.user.email,
          tenantId: leave.user.tenantId,
        },
      }),
    );
  }

  /**
   * Get leave by ID with tenant isolation
   */
  async findLeaveById(id: string, tenantId?: string): Promise<LeavePayload> {
    const leave = await this.prisma.leave.findFirst({
      where: {
        id,
        ...(tenantId && { tenantId }),
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    if (!leave) {
      throw new NotFoundException('Leave not found');
    }

    return {
      id: leave.id,
      tenantId: leave.tenantId,
      userId: leave.userId,
      leaveType: leave.leaveType,
      startDate: leave.startDate,
      endDate: leave.endDate,
      days: leave.days,
      reason: leave.reason,
      status: leave.status,
      approvedBy: leave.approvedBy,
      approvedAt: leave.approvedAt,
      rejectedReason: leave.rejectedReason,
      createdAt: leave.createdAt,
      updatedAt: leave.updatedAt,
      user: {
        id: leave.user.id,
        name: leave.user.name,
        email: leave.user.email,
        tenantId: leave.user.tenantId,
      },
    };
  }

  /**
   * Create leave application
   */
  async createLeave(
    data: CreateLeaveInput,
    applicantUserId: string,
    tenantId: string,
  ): Promise<LeavePayload> {
    const userId = data.userId || applicantUserId;

    // Verify user exists and belongs to tenant
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Calculate number of days including start and end dates
    const days = this.calculateDays(data.startDate, data.endDate);

    // Check balance for paid leave types
    if (data.leaveType !== 'UNPAID') {
      const availableBalance = await this.getCurrentAvailableBalance(
        userId,
        data.leaveType,
      );

      const daysDecimal = new Prisma.Decimal(days);
      if (availableBalance.lt(daysDecimal)) {
        throw new BadRequestException(
          `Insufficient ${data.leaveType} leave balance. Available: ${availableBalance.toString()}, Required: ${days}`,
        );
      }

      // Reserve balance for pending leave
      await this.reservePendingBalance(userId, data.leaveType, days);
    }

    // Create leave application
    const leave = await this.prisma.leave.create({
      data: {
        tenantId: user.tenantId,
        userId,
        leaveType: data.leaveType,
        startDate: data.startDate,
        endDate: data.endDate,
        days: new Prisma.Decimal(days),
        reason: data.reason,
        status: LeaveStatus.PENDING,
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    return {
      id: leave.id,
      tenantId: leave.tenantId,
      userId: leave.userId,
      leaveType: leave.leaveType,
      startDate: leave.startDate,
      endDate: leave.endDate,
      days: leave.days,
      reason: leave.reason,
      status: leave.status,
      approvedBy: leave.approvedBy,
      approvedAt: leave.approvedAt,
      rejectedReason: leave.rejectedReason,
      createdAt: leave.createdAt,
      updatedAt: leave.updatedAt,
      user: {
        id: leave.user.id,
        name: leave.user.name,
        email: leave.user.email,
        tenantId: leave.user.tenantId,
      },
    };
  }

  /**
   * Get user roles from database
   */
  private async getUserRoles(userId: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user.userRoles.map((ur) => ur.role.name);
  }

  /**
   * Check if user has permission to view all leaves (permission-based check)
   * Users with leave approval permission can view all leaves
   */
  private async canViewAllLeaves(userId: string): Promise<boolean> {
    try {
      const userPermissions =
        await this.permissionsService.getUserPermissionsById(userId);
      // Check if user has permission to approve leaves (indicates they can manage/view all leaves)
      return (
        userPermissions.resourcePermissions[RESOURCES.LEAVE]?.includes(
          ACTIONS.APPROVE,
        ) || false
      );
    } catch {
      // If permission check fails, return false (restrictive by default)
      return false;
    }
  }

  /**
   * Filter leaves based on team hierarchy visibility
   * Users can see:
   * - Their own leaves
   * - All leaves from team members in the same teams (regardless of hierarchy)
   * - All leaves if HR/Admin
   */
  async filterLeavesByTeamHierarchy(
    leaves: LeavePayload[],
    viewerUserId: string,
    tenantId: string,
  ): Promise<LeavePayload[]> {
    // Users with leave approval permission can see all leaves
    const canViewAll = await this.canViewAllLeaves(viewerUserId);
    if (canViewAll) {
      return leaves;
    }

    // Get all teams the viewer is a member of
    const viewerTeamMembers = await this.prisma.teamMember.findMany({
      where: {
        userId: viewerUserId,
        tenantId,
        isDelete: false,
      },
      select: {
        teamId: true,
      },
    });

    // Get all team IDs the viewer is in
    const viewerTeamIds = viewerTeamMembers.map((tm) => tm.teamId);

    // If viewer is not in any team, only show their own leaves
    if (viewerTeamIds.length === 0) {
      return leaves.filter((leave) => leave.userId === viewerUserId);
    }

    // Get all team members in the same teams as the viewer
    const teamMemberUserIds = await this.prisma.teamMember.findMany({
      where: {
        teamId: {
          in: viewerTeamIds,
        },
        tenantId,
        isDelete: false,
      },
      select: {
        userId: true,
      },
    });

    // Create a set of user IDs from the same teams (including the viewer)
    // Using Set to automatically deduplicate user IDs (user can be in multiple teams)
    const teamMemberIdsSet = new Set<string>([viewerUserId]);
    teamMemberUserIds.forEach((tm) => {
      const userId = tm.userId as string;
      teamMemberIdsSet.add(userId);
    });

    // Filter leaves: include all leaves from team members in the same teams
    return leaves.filter((leave) => teamMemberIdsSet.has(leave.userId));
  }

  /**
   * Check if approver can approve requester based on role hierarchy
   */
  private canApproveBasedOnHierarchy(
    approverRoles: string[],
    requesterRoles: string[],
    isSelfApproval: boolean,
  ): boolean {
    // Prevent self-approval unless the approver is SUPER_ADMIN
    if (isSelfApproval) {
      // Only SUPER_ADMIN can approve their own requests
      return approverRoles.includes(ROLES.SUPER_ADMIN);
    }

    // Check if any of the approver's roles can approve any of the requester's roles
    for (const approverRole of approverRoles) {
      const approvableRoles = ROLE_HIERARCHY[approverRole];
      if (!approvableRoles) {
        continue;
      }

      // Check if any requester role is in the approvable roles list
      // Exclude self-approval: approver cannot approve their own role unless it's SUPER_ADMIN
      for (const requesterRole of requesterRoles) {
        if (approvableRoles.includes(requesterRole)) {
          // If approver has the same role as requester, it's not allowed (except SUPER_ADMIN)
          if (
            approverRole === requesterRole &&
            approverRole !== ROLES.SUPER_ADMIN
          ) {
            continue;
          }
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Update leave status (approve/reject)
   * Uses team hierarchy for authorization: only the assigned approver (based on team hierarchy) can approve
   */
  async updateLeaveStatus(
    id: string,
    data: UpdateLeaveStatusInput,
    approverUserId: string,
    tenantId: string,
    approverRoles: string[],
  ): Promise<LeavePayload> {
    const leave = await this.findLeaveById(id, tenantId);

    // Validate leave is pending
    if (leave.status !== LeaveStatus.PENDING) {
      throw new BadRequestException(
        `Leave is already ${leave.status.toLowerCase()}`,
      );
    }

    // Prevent self-approval (unless SUPER_ADMIN)
    const isSelfApproval = approverUserId === leave.userId;
    if (isSelfApproval && !approverRoles.includes(ROLES.SUPER_ADMIN)) {
      throw new ForbiddenException(
        'You cannot approve or reject your own leave request',
      );
    }

    // Check if approver can approve this leave based on team hierarchy
    const canApprove = await this.teamAuthorizationService.canApproveLeave(
      approverUserId,
      leave.id,
    );

    if (!canApprove) {
      throw new ForbiddenException(
        'You do not have permission to approve/reject this leave request. Only the assigned team leader, HR, or Admin can approve.',
      );
    }

    // Use transaction for atomic status and balance updates
    const updatedLeave = await this.prisma.$transaction(async (tx) => {
      // Update leave status
      const updated = await tx.leave.update({
        where: { id },
        data: {
          status: data.status,
          approvedBy: approverUserId,
          approvedAt: new Date(),
          rejectedReason:
            data.status === 'REJECTED' ? data.rejectedReason : null,
        },
        include: {
          user: {
            select: this.userSelect,
          },
        },
      });

      // Update balance based on status
      if (leave.leaveType !== 'UNPAID') {
        if (data.status === LeaveStatus.APPROVED) {
          // Move balance from pending to approved
          await this.approveLeaveBalanceTransaction(
            tx,
            leave.userId,
            leave.leaveType,
            leave.days,
          );
        } else if (data.status === LeaveStatus.REJECTED) {
          // Release pending balance
          await this.releasePendingBalanceTransaction(
            tx,
            leave.userId,
            leave.leaveType,
            leave.days,
          );
        }
      }

      return updated;
    });

    return {
      id: updatedLeave.id,
      tenantId: updatedLeave.tenantId,
      userId: updatedLeave.userId,
      leaveType: updatedLeave.leaveType,
      startDate: updatedLeave.startDate,
      endDate: updatedLeave.endDate,
      days: updatedLeave.days,
      reason: updatedLeave.reason,
      status: updatedLeave.status,
      approvedBy: updatedLeave.approvedBy,
      approvedAt: updatedLeave.approvedAt,
      rejectedReason: updatedLeave.rejectedReason,
      createdAt: updatedLeave.createdAt,
      updatedAt: updatedLeave.updatedAt,
      user: {
        id: updatedLeave.user.id,
        name: updatedLeave.user.name,
        email: updatedLeave.user.email,
        tenantId: updatedLeave.user.tenantId,
      },
    };
  }

  // Calculate days between start and end date (inclusive)
  private calculateDays(startDate: Date, endDate: Date): number {
    const diffTime = endDate.getTime() - startDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays;
  }

  private async reservePendingBalance(
    userId: string,
    leaveType: LeaveType,
    days: number,
  ): Promise<void> {
    const leaveBalance = await this.findLeaveBalanceByUserAndType(
      userId,
      leaveType,
    );

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    await this.prisma.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        pendingBalance: {
          increment: new Prisma.Decimal(days),
        },
      },
    });
  }

  private async approveLeaveBalance(
    userId: string,
    leaveType: LeaveType,
    days: Prisma.Decimal,
  ): Promise<void> {
    const leaveBalance = await this.findLeaveBalanceByUserAndType(
      userId,
      leaveType,
    );

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    await this.prisma.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        approvedBalance: {
          increment: days,
        },
        pendingBalance: {
          decrement: days,
        },
      },
    });
  }

  private async approveLeaveBalanceTransaction(
    tx: TransactionClient,
    userId: string,
    leaveType: LeaveType,
    days: Prisma.Decimal,
  ): Promise<void> {
    const leaveBalance = await tx.leaveBalance.findUnique({
      where: {
        userId_leaveType: {
          userId,
          leaveType,
        },
      },
    });

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    await tx.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        approvedBalance: {
          increment: days,
        },
        pendingBalance: {
          decrement: days,
        },
      },
    });
  }

  private async releasePendingBalance(
    userId: string,
    leaveType: LeaveType,
    days: Prisma.Decimal,
  ): Promise<void> {
    const leaveBalance = await this.findLeaveBalanceByUserAndType(
      userId,
      leaveType,
    );

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    await this.prisma.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        pendingBalance: {
          decrement: days,
        },
      },
    });
  }

  private async releasePendingBalanceTransaction(
    tx: TransactionClient,
    userId: string,
    leaveType: LeaveType,
    days: Prisma.Decimal,
  ): Promise<void> {
    const leaveBalance = await tx.leaveBalance.findUnique({
      where: {
        userId_leaveType: {
          userId,
          leaveType,
        },
      },
    });

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    await tx.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        pendingBalance: {
          decrement: days,
        },
      },
    });
  }

  /**
   * Recalculate leave balance from actual leave records for consistency
   */
  async recalculateLeaveBalance(
    userId: string,
    leaveType: LeaveType,
  ): Promise<LeaveBalancePayload> {
    const leaveBalance = await this.findLeaveBalanceByUserAndType(
      userId,
      leaveType,
    );

    if (!leaveBalance) {
      throw new NotFoundException(
        `Leave balance for ${leaveType} not found for user`,
      );
    }

    // Calculate approved balance from approved leaves
    const approvedLeaves = await this.prisma.leave.findMany({
      where: {
        userId,
        leaveType,
        status: LeaveStatus.APPROVED,
      },
      select: {
        days: true,
      },
    });

    const actualApprovedBalance = approvedLeaves.reduce(
      (sum, leave) => sum.plus(leave.days),
      new Prisma.Decimal(0),
    );

    // Calculate pending balance from pending leaves
    const pendingLeaves = await this.prisma.leave.findMany({
      where: {
        userId,
        leaveType,
        status: LeaveStatus.PENDING,
      },
      select: {
        days: true,
      },
    });

    const actualPendingBalance = pendingLeaves.reduce(
      (sum, leave) => sum.plus(leave.days),
      new Prisma.Decimal(0),
    );

    // Update balance with recalculated values
    const updated = await this.prisma.leaveBalance.update({
      where: { id: leaveBalance.id },
      data: {
        approvedBalance: actualApprovedBalance,
        pendingBalance: actualPendingBalance,
      },
      include: {
        user: {
          select: this.userSelect,
        },
      },
    });

    return {
      id: updated.id,
      tenantId: updated.tenantId,
      userId: updated.userId,
      leaveType: updated.leaveType,
      totalBalance: updated.totalBalance,
      approvedBalance: updated.approvedBalance,
      pendingBalance: updated.pendingBalance,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      user: {
        id: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        tenantId: updated.user.tenantId,
      },
    };
  }
}
