/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { TeamService } from './team.service';
import { TeamAuthorizationService } from './team-authorization.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { prismaContextService } from '../prisma/prisma-context.service';
import type { UserPayload } from '../interfaces';
import { RESOURCES, ACTIONS, ROLES } from '../constants';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import type { TeamHierarchyPayload, TeamMemberHierarchyNode } from './types';
import { createTeamSchema, type CreateTeamDto } from './dto/create-team.dto';
import { updateTeamSchema, type UpdateTeamDto } from './dto/update-team.dto';
import {
  createTeamMemberSchema,
  type CreateTeamMemberDto,
} from './dto/create-team-member.dto';
import {
  updateTeamMemberSchema,
  type UpdateTeamMemberDto,
} from './dto/update-team-member.dto';
import type {
  SingleTeamResponse,
  SingleTeamDetailResponse,
  MultipleTeamsResponse,
} from './dto/team-response.dto';
import type {
  SingleTeamMemberResponse,
  MultipleTeamMembersResponse,
} from './dto/team-member-response.dto';
import { LeaveStatus } from '@prisma/client';

type TeamHierarchyResponse = {
  success: true;
  data: TeamHierarchyPayload;
};

type LeaderSubtreeResponse = {
  success: true;
  data: TeamMemberHierarchyNode | null;
};

type PendingApprovalsResponse = {
  success: true;
  data: Array<{
    leave: any; // LeavePayload
    canApprove: boolean;
    canReject: boolean;
    reason: string | null;
  }>;
};

@Controller('teams')
@UseGuards(JwtAuthGuard)
export class TeamController {
  constructor(
    private readonly teamService: TeamService,
    private readonly teamAuthorizationService: TeamAuthorizationService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Check if user has SUPER_ADMIN role
   */
  private isSuperAdmin(user: UserPayload): boolean {
    return user.roles.includes(ROLES.SUPER_ADMIN);
  }

  /**
   * Get teams where current user is a member
   * MUST come before /:teamId route
   */
  @Get('my')
  async getMyTeams(
    @GetUser() user: UserPayload,
  ): Promise<MultipleTeamsResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const teams = await this.teamService.findMyTeams(user.id, user.tenantId);

    const response: MultipleTeamsResponse = {
      success: true,
      data: teams.map((team) => ({
        id: team.id,
        name: team.name,
        description: team.description,
        tenantId: team.tenantId,
        createdAt: team.createdAt.toISOString(),
        updatedAt: team.updatedAt.toISOString(),
      })),
    };

    return response;
  }

  /**
   * Get pending leave approvals for teams the user leads
   * MUST come before /:teamId route
   */
  @Get('pending-approvals')
  async getPendingApprovals(
    @Query('tenantId') tenantId?: string,
    @GetUser() user?: UserPayload,
  ): Promise<PendingApprovalsResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // SUPER_ADMIN can view all pending leaves across all tenants
    // For superadmin, use provided tenantId or show all
    let targetTenantId: string | undefined;
    if (this.isSuperAdmin(user)) {
      targetTenantId = tenantId;
    } else {
      targetTenantId = user.tenantId;
    }

    // Get all pending leaves
    const leaves = await this.prisma.leave.findMany({
      where: {
        ...(targetTenantId && { tenantId: targetTenantId }),
        status: LeaveStatus.PENDING,
        isDelete: false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            tenantId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const allPendingLeaves = leaves.map((leave) => ({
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
      user: leave.user,
    }));

    // Filter to only leaves the user can approve
    const approvalsData = await Promise.all(
      allPendingLeaves.map(async (leave) => {
        const canApprove = await this.teamAuthorizationService.canApproveLeave(
          user.id,
          leave.id,
        );

        return {
          leave,
          canApprove,
          canReject: canApprove,
          reason: canApprove
            ? null
            : 'Managed by another leader or insufficient permissions',
        };
      }),
    );

    // Filter to only include leaves where user can approve (or show all with flags)
    const response: PendingApprovalsResponse = {
      success: true,
      data: approvalsData,
    };

    return response;
  }

  /**
   * Get subtree by leader TeamMember
   * MUST come before /:teamId route
   */
  @Get('members/:leaderTeamMemberId/subtree')
  async getLeaderSubtree(
    @Param('leaderTeamMemberId') leaderTeamMemberId: string,
    @GetUser() user: UserPayload,
  ): Promise<LeaderSubtreeResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const leaderTeamMember =
      await this.teamService.findTeamMemberById(leaderTeamMemberId);

    const canView = await this.teamAuthorizationService.canViewTeam(
      user.id,
      leaderTeamMember.teamId,
    );

    if (!canView) {
      throw new ForbiddenException(
        'You do not have permission to view this team hierarchy',
      );
    }

    const subtree = await this.teamService.getLeaderSubtree(
      leaderTeamMemberId,
      leaderTeamMember.tenantId,
    );

    return {
      success: true,
      data: subtree,
    };
  }

  /**
   * List all teams for a tenant
   * SUPER_ADMIN can view teams across all tenants by providing tenantId query param
   */
  @Get()
  async findAllTeams(
    @Query('tenantId') tenantId?: string,
    @GetUser() user?: UserPayload,
  ): Promise<MultipleTeamsResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // SUPER_ADMIN can access any tenant, others are restricted to their tenant
    let targetTenantId: string;
    if (this.isSuperAdmin(user)) {
      if (!tenantId) {
        throw new ForbiddenException(
          'SUPER_ADMIN must provide tenantId query parameter',
        );
      }
      targetTenantId = tenantId;
    } else {
      targetTenantId = tenantId || user.tenantId;
    }

    const teams = await this.teamService.findAllTeams(targetTenantId);

    const response: MultipleTeamsResponse = {
      success: true,
      data: teams.map((team) => ({
        id: team.id,
        name: team.name,
        description: team.description,
        tenantId: team.tenantId,
        createdBy: team.createdBy,
        createdAt: team.createdAt.toISOString(),
        updatedBy: team.updatedBy,
        updatedAt: team.updatedAt.toISOString(),
        deletedBy: team.deletedBy,
        deletedAt: team.deletedAt?.toISOString() ?? null,
        isDelete: team.isDelete,
        memberCount: team.memberCount,
        leader: team.leader,
      })),
    };

    return response;
  }

  /**
   * Create a new team
   * SUPER_ADMIN can create teams in any tenant by providing tenantId query parameter
   */
  @Post()
  async createTeam(
    @Body(new ZodValidationPipe(createTeamSchema)) data: CreateTeamDto,
    @Query('tenantId') tenantId?: string,
    @GetUser() user?: UserPayload,
  ): Promise<SingleTeamResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    return await prismaContextService.runWithUser(user.id, async () => {
      // SUPER_ADMIN can create teams in any tenant
      let targetTenantId: string;
      if (this.isSuperAdmin(user)) {
        if (!tenantId) {
          throw new ForbiddenException(
            'SUPER_ADMIN must provide tenantId query parameter',
          );
        }
        targetTenantId = tenantId;
      } else {
        targetTenantId = user.tenantId;
      }

      const team = await this.teamService.createTeam(data, targetTenantId);
      const { memberCount, leader } =
        await this.teamService.getTeamMemberCountAndLeader(team.id);

      const response: SingleTeamResponse = {
        success: true,
        data: {
          id: team.id,
          name: team.name,
          description: team.description,
          tenantId: team.tenantId,
          createdBy: team.createdBy,
          createdAt: team.createdAt.toISOString(),
          updatedBy: team.updatedBy,
          updatedAt: team.updatedAt.toISOString(),
          deletedBy: team.deletedBy,
          deletedAt: team.deletedAt?.toISOString() ?? null,
          isDelete: team.isDelete,
          memberCount,
          leader,
        },
      };

      return response;
    });
  }

  /**
   * Get full team hierarchy
   * SUPER_ADMIN can view any team hierarchy across all tenants
   */
  @Get(':teamId/hierarchy')
  async getTeamHierarchy(
    @Param('teamId') teamId: string,
    @GetUser() user: UserPayload,
  ): Promise<TeamHierarchyResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const canView = await this.teamAuthorizationService.canViewTeam(
      user.id,
      teamId,
    );

    if (!canView) {
      throw new ForbiddenException(
        'You do not have permission to view this team',
      );
    }

    // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
    const team = await this.prisma.team.findFirst({
      where: { id: teamId, isDelete: false },
      select: { tenantId: true },
    });

    if (!team) {
      throw new ForbiddenException('Team not found');
    }

    const hierarchy = await this.teamService.getTeamHierarchy(
      teamId,
      team.tenantId,
    );

    return {
      success: true,
      data: hierarchy,
    };
  }

  /**
   * Get team details
   * SUPER_ADMIN can view any team across all tenants
   */
  @Get(':teamId')
  async getTeamById(
    @Param('teamId') teamId: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamDetailResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const canView = await this.teamAuthorizationService.canViewTeam(
      user.id,
      teamId,
    );

    if (!canView) {
      throw new ForbiddenException(
        'You do not have permission to view this team',
      );
    }

    // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
    const teamForTenant = await this.prisma.team.findFirst({
      where: { id: teamId, isDelete: false },
      select: { tenantId: true },
    });

    if (!teamForTenant) {
      throw new ForbiddenException('Team not found');
    }

    const team = await this.teamService.findTeamById(
      teamId,
      teamForTenant.tenantId,
    );

    // Get all members with canManage flags
    const members = await Promise.all(
      team.teamMembers.map(async (member) => {
        const canManage =
          user.id === member.userId ||
          (await this.teamAuthorizationService.canManageMember(
            user.id,
            member.id,
          ));

        return {
          id: member.id,
          userId: member.userId,
          teamId: member.teamId,
          teamLeaderId: member.teamLeaderId,
          isLeader: member.isLeader,
          user: member.user,
          canManage,
          createdAt: member.createdAt.toISOString(),
          updatedAt: member.updatedAt.toISOString(),
        };
      }),
    );

    const { memberCount, leader } =
      await this.teamService.getTeamMemberCountAndLeader(team.id);

    const response: SingleTeamDetailResponse = {
      success: true,
      data: {
        id: team.id,
        name: team.name,
        description: team.description,
        tenantId: team.tenantId,
        createdBy: team.createdBy,
        createdAt: team.createdAt.toISOString(),
        updatedBy: team.updatedBy,
        updatedAt: team.updatedAt.toISOString(),
        deletedBy: team.deletedBy,
        deletedAt: team.deletedAt?.toISOString() ?? null,
        isDelete: team.isDelete,
        memberCount,
        leader,
        members,
      },
    };

    return response;
  }

  /**
   * Update a team
   * SUPER_ADMIN can update any team across all tenants
   */
  @Patch(':teamId')
  async updateTeam(
    @Param('teamId') teamId: string,
    @Body(new ZodValidationPipe(updateTeamSchema)) data: UpdateTeamDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamResponse> {
    return await prismaContextService.runWithUser(user.id, async () => {
      // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
      const teamForTenant = await this.prisma.team.findFirst({
        where: { id: teamId, isDelete: false },
        select: { tenantId: true },
      });

      if (!teamForTenant) {
        throw new ForbiddenException('Team not found');
      }

      // Check if user can view (which includes update permission check)
      const canView = await this.teamAuthorizationService.canViewTeam(
        user.id,
        teamId,
      );

      if (!canView) {
        throw new ForbiddenException(
          'You do not have permission to update this team',
        );
      }

      const team = await this.teamService.updateTeam(
        teamId,
        data,
        teamForTenant.tenantId,
      );
      const { memberCount, leader } =
        await this.teamService.getTeamMemberCountAndLeader(team.id);

      const response: SingleTeamResponse = {
        success: true,
        data: {
          id: team.id,
          name: team.name,
          description: team.description,
          tenantId: team.tenantId,
          createdBy: team.createdBy,
          createdAt: team.createdAt.toISOString(),
          updatedBy: team.updatedBy,
          updatedAt: team.updatedAt.toISOString(),
          deletedBy: team.deletedBy,
          deletedAt: team.deletedAt?.toISOString() ?? null,
          isDelete: team.isDelete,
          memberCount,
          leader,
        },
      };

      return response;
    });
  }

  /**
   * Delete a team
   * SUPER_ADMIN can delete any team across all tenants
   */
  @Delete(':teamId')
  async deleteTeam(
    @Param('teamId') teamId: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamResponse> {
    return await prismaContextService.runWithUser(user.id, async () => {
      // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
      const teamForTenant = await this.prisma.team.findFirst({
        where: { id: teamId, isDelete: false },
        select: { tenantId: true },
      });

      if (!teamForTenant) {
        throw new ForbiddenException('Team not found');
      }

      // Check if user can view (which includes delete permission check)
      const canView = await this.teamAuthorizationService.canViewTeam(
        user.id,
        teamId,
      );

      if (!canView) {
        throw new ForbiddenException(
          'You do not have permission to delete this team',
        );
      }

      const team = await this.teamService.deleteTeam(
        teamId,
        teamForTenant.tenantId,
      );
      // For deleted teams, memberCount will be 0 and leader will be undefined
      const { memberCount, leader } =
        await this.teamService.getTeamMemberCountAndLeader(team.id);

      const response: SingleTeamResponse = {
        success: true,
        data: {
          id: team.id,
          name: team.name,
          description: team.description,
          tenantId: team.tenantId,
          createdBy: team.createdBy,
          createdAt: team.createdAt.toISOString(),
          updatedBy: team.updatedBy,
          updatedAt: team.updatedAt.toISOString(),
          deletedBy: team.deletedBy,
          deletedAt: team.deletedAt?.toISOString() ?? null,
          isDelete: team.isDelete,
          memberCount,
          leader,
        },
      };

      return response;
    });
  }

  /**
   * Get all members of a team
   * SUPER_ADMIN can view members of any team across all tenants
   */
  @Get(':teamId/members')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.TEAM_MEMBER, action: ACTIONS.READ })
  async getTeamMembers(
    @Param('teamId') teamId: string,
    @GetUser() user: UserPayload,
  ): Promise<MultipleTeamMembersResponse> {
    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    const canView = await this.teamAuthorizationService.canViewTeam(
      user.id,
      teamId,
    );

    if (!canView) {
      throw new ForbiddenException(
        'You do not have permission to view this team',
      );
    }

    // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
    const teamForTenant = await this.prisma.team.findFirst({
      where: { id: teamId, isDelete: false },
      select: { tenantId: true },
    });

    if (!teamForTenant) {
      throw new ForbiddenException('Team not found');
    }

    const members = await this.teamService.findTeamMembers(
      teamId,
      teamForTenant.tenantId,
    );

    const membersWithCanManage = await Promise.all(
      members.map(async (member) => {
        const canManage =
          user.id === member.userId ||
          (await this.teamAuthorizationService.canManageMember(
            user.id,
            member.id,
          ));

        return {
          id: member.id,
          userId: member.userId,
          teamId: member.teamId,
          teamLeaderId: member.teamLeaderId,
          isLeader: member.isLeader,
          user: member.user,
          canManage,
          createdAt: member.createdAt.toISOString(),
          updatedAt: member.updatedAt.toISOString(),
        };
      }),
    );

    const response: MultipleTeamMembersResponse = {
      success: true,
      data: membersWithCanManage,
    };

    return response;
  }

  /**
   * Add a member to a team
   * SUPER_ADMIN can add members to any team across all tenants
   */
  @Post(':teamId/members')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.TEAM_MEMBER, action: ACTIONS.CREATE })
  async createTeamMember(
    @Param('teamId') teamId: string,
    @Body(new ZodValidationPipe(createTeamMemberSchema))
    data: CreateTeamMemberDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamMemberResponse> {
    return await prismaContextService.runWithUser(user.id, async () => {
      // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
      const teamForTenant = await this.prisma.team.findFirst({
        where: { id: teamId, isDelete: false },
        select: { tenantId: true },
      });

      if (!teamForTenant) {
        throw new ForbiddenException('Team not found');
      }

      // Check if user can view (which includes create permission check)
      const canView = await this.teamAuthorizationService.canViewTeam(
        user.id,
        teamId,
      );

      if (!canView) {
        throw new ForbiddenException(
          'You do not have permission to add members to this team',
        );
      }

      const teamMember = await this.teamService.createTeamMember(
        teamId,
        data,
        teamForTenant.tenantId,
      );

      const response: SingleTeamMemberResponse = {
        success: true,
        data: {
          id: teamMember.id,
          userId: teamMember.userId,
          teamId: teamMember.teamId,
          teamLeaderId: teamMember.teamLeaderId,
          isLeader: teamMember.isLeader,
          user: teamMember.user,
          createdAt: teamMember.createdAt.toISOString(),
          updatedAt: teamMember.updatedAt.toISOString(),
        },
      };

      return response;
    });
  }

  /**
   * Update a team member
   * SUPER_ADMIN can update members of any team across all tenants
   */
  @Patch(':teamId/members/:userId')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.TEAM_MEMBER, action: ACTIONS.UPDATE })
  async updateTeamMember(
    @Param('teamId') teamId: string,
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(updateTeamMemberSchema))
    data: UpdateTeamMemberDto,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamMemberResponse> {
    return await prismaContextService.runWithUser(user.id, async () => {
      // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
      const teamForTenant = await this.prisma.team.findFirst({
        where: { id: teamId, isDelete: false },
        select: { tenantId: true },
      });

      if (!teamForTenant) {
        throw new ForbiddenException('Team not found');
      }

      // Check if user can manage this member
      const teamMemberForCheck = await this.prisma.teamMember.findFirst({
        where: {
          teamId,
          userId,
          isDelete: false,
        },
      });

      if (!teamMemberForCheck) {
        throw new ForbiddenException('Team member not found');
      }

      const canManage = await this.teamAuthorizationService.canManageMember(
        user.id,
        teamMemberForCheck.id,
      );

      if (!canManage) {
        throw new ForbiddenException(
          'You do not have permission to update this team member',
        );
      }

      const teamMember = await this.teamService.updateTeamMember(
        teamId,
        userId,
        data,
        teamForTenant.tenantId,
      );

      const response: SingleTeamMemberResponse = {
        success: true,
        data: {
          id: teamMember.id,
          userId: teamMember.userId,
          teamId: teamMember.teamId,
          teamLeaderId: teamMember.teamLeaderId,
          isLeader: teamMember.isLeader,
          user: teamMember.user,
          createdAt: teamMember.createdAt.toISOString(),
          updatedAt: teamMember.updatedAt.toISOString(),
        },
      };

      return response;
    });
  }

  /**
   * Remove a member from a team
   * SUPER_ADMIN can remove members from any team across all tenants
   */
  @Delete(':teamId/members/:userId')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.TEAM_MEMBER, action: ACTIONS.DELETE })
  async deleteTeamMember(
    @Param('teamId') teamId: string,
    @Param('userId') userId: string,
    @GetUser() user: UserPayload,
  ): Promise<SingleTeamMemberResponse> {
    return await prismaContextService.runWithUser(user.id, async () => {
      // Get team to determine tenantId (SUPER_ADMIN can access any tenant)
      const teamForTenant = await this.prisma.team.findFirst({
        where: { id: teamId, isDelete: false },
        select: { tenantId: true },
      });

      if (!teamForTenant) {
        throw new ForbiddenException('Team not found');
      }

      // Check if user can manage this member
      const teamMemberForCheck = await this.prisma.teamMember.findFirst({
        where: {
          teamId,
          userId,
          isDelete: false,
        },
      });

      if (!teamMemberForCheck) {
        throw new ForbiddenException('Team member not found');
      }

      const canManage = await this.teamAuthorizationService.canManageMember(
        user.id,
        teamMemberForCheck.id,
      );

      if (!canManage) {
        throw new ForbiddenException(
          'You do not have permission to remove this team member',
        );
      }

      const teamMember = await this.teamService.deleteTeamMember(
        teamId,
        userId,
        teamForTenant.tenantId,
      );

      // Get user data for response (member is soft-deleted but user data still needed)
      const memberUser = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });

      const response: SingleTeamMemberResponse = {
        success: true,
        data: {
          id: teamMember.id,
          userId: teamMember.userId,
          teamId: teamMember.teamId,
          teamLeaderId: teamMember.teamLeaderId,
          isLeader: teamMember.isLeader,
          user: memberUser || {
            id: userId,
            name: '',
            email: '',
          },
          createdAt: teamMember.createdAt.toISOString(),
          updatedAt: teamMember.updatedAt.toISOString(),
        },
      };

      return response;
    });
  }
}
