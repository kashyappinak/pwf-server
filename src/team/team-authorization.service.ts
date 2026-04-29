import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeamService } from './team.service';
import { ROLES } from '../constants';

@Injectable()
export class TeamAuthorizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly teamService: TeamService,
  ) {}

  /**
   * Check if user has SUPER_ADMIN role (bypasses tenant restrictions)
   */
  private async hasSuperAdminRole(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        isDelete: false,
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      return false;
    }

    return user.userRoles.some((ur) => ur.role.name === ROLES.SUPER_ADMIN);
  }

  /**
   * Check if user has HR role
   */
  private async hasHRRole(userId: string, tenantId: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        isDelete: false,
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      return false;
    }

    return user.userRoles.some((ur) => ur.role.name === ROLES.HR);
  }

  /**
   * Check if user has Admin role (SUPER_ADMIN, TENANT_ADMIN, or ADMIN)
   */
  private async hasAdminRole(
    userId: string,
    tenantId: string,
  ): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        isDelete: false,
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      return false;
    }

    const adminRoles = [ROLES.SUPER_ADMIN, ROLES.TENANT_ADMIN, ROLES.ADMIN];
    return user.userRoles.some((ur) => adminRoles.includes(ur.role.name));
  }

  /**
   * Check if user can view a team
   * - SUPER_ADMIN can view any team across all tenants
   * - Any team member can view their team
   * - HR/Admin can view any team in their tenant
   */
  async canViewTeam(userId: string, teamId: string): Promise<boolean> {
    // SUPER_ADMIN can view any team
    const isSuperAdmin = await this.hasSuperAdminRole(userId);
    if (isSuperAdmin) {
      return true;
    }

    // Get tenant ID from team
    const team = await this.prisma.team.findFirst({
      where: {
        id: teamId,
        isDelete: false,
      },
      select: { tenantId: true },
    });

    if (!team) {
      return false;
    }

    // Admin/HR can view any team
    const isAdmin = await this.hasAdminRole(userId, team.tenantId);
    const isHR = await this.hasHRRole(userId, team.tenantId);
    if (isAdmin || isHR) {
      return true;
    }

    // Check if user is a member of the team
    const teamMember = await this.teamService.findTeamMemberByUserAndTeam(
      userId,
      teamId,
      team.tenantId,
    );

    return teamMember !== null;
  }

  /**
   * Check if a leader can manage a specific member
   * - SUPER_ADMIN can manage anyone across all tenants
   * - Leader can manage only members in their subtree
   * - HR/Admin can manage anyone in their tenant
   */
  async canManageMember(
    leaderUserId: string,
    memberTeamMemberId: string,
  ): Promise<boolean> {
    // SUPER_ADMIN can manage anyone
    const isSuperAdmin = await this.hasSuperAdminRole(leaderUserId);
    if (isSuperAdmin) {
      return true;
    }

    // Get the member's team member record
    const memberTeamMember = await this.teamService.findTeamMemberById(
      memberTeamMemberId,
    );

    // Admin/HR can manage anyone
    const isAdmin = await this.hasAdminRole(
      leaderUserId,
      memberTeamMember.tenantId,
    );
    const isHR = await this.hasHRRole(leaderUserId, memberTeamMember.tenantId);
    if (isAdmin || isHR) {
      return true;
    }

    // Get leader's team member records (user can be in multiple teams)
    const leaderTeamMembers = await this.teamService.findTeamMembersByUser(
      leaderUserId,
      memberTeamMember.tenantId,
    );

    // Check if leader is a leader in the same team as the member
    const leaderTeamMember = leaderTeamMembers.find(
      (tm) =>
        tm.teamId === memberTeamMember.teamId &&
        (tm.isLeader || tm.teamLeaderId === null),
    );

    if (!leaderTeamMember) {
      return false;
    }

    // Check if member is in leader's subtree
    return this.teamService.isDescendantOfLeader(
      memberTeamMember.userId,
      leaderTeamMember.id,
      memberTeamMember.tenantId,
    );
  }

  /**
   * Resolve the approver userId for a leave request based on team hierarchy
   * Hierarchy: Applicant → Reporting To (Team Leader) → HR
   * Rules:
   * 1. Check if applicant has a reporting to (team leader via teamLeaderId)
   * 2. If reporting to exists, assign to that person (regardless of their role)
   * 3. If no reporting to found, assign to HR
   * Returns null if no approver can be found
   */
  async resolveLeaveApprover(
    applicantUserId: string,
    tenantId: string,
  ): Promise<string | null> {
    // Get all team memberships for the applicant
    const applicantTeamMembers =
      await this.teamService.findTeamMembersByUser(applicantUserId, tenantId);

    if (applicantTeamMembers.length === 0) {
      // No team membership - assign to HR
      return this.findHRUserId(tenantId);
    }

    // Check for a reporting to (team leader) in any of the applicant's teams
    for (const teamMember of applicantTeamMembers) {
      if (teamMember.teamLeaderId) {
        // Find the team leader's TeamMember record
        const teamLeader = await this.teamService.findTeamMemberById(
          teamMember.teamLeaderId,
          tenantId,
        );
        if (teamLeader) {
          // Assign directly to the reporting to (team leader), regardless of their role
          return teamLeader.userId;
        }
      }
    }

    // No reporting to (team leader) found - assign to HR
    const hrUserId = await this.findHRUserId(tenantId);
    if (hrUserId) {
      return hrUserId;
    }

    // No HR found - assign to Admin
    return this.findAdminUserId(tenantId);
  }

  /**
   * Check if a user can approve a specific leave request
   * - SUPER_ADMIN can always approve any leave across all tenants
   * - Only the assigned approver (based on team hierarchy) can approve
   * - HR/Admin can always approve in their tenant
   */
  async canApproveLeave(
    approverUserId: string,
    leaveId: string,
  ): Promise<boolean> {
    // Get the leave request
    const leave = await this.prisma.leave.findFirst({
      where: {
        id: leaveId,
      },
    });

    if (!leave) {
      throw new NotFoundException('Leave not found');
    }

    // SUPER_ADMIN can always approve
    const isSuperAdmin = await this.hasSuperAdminRole(approverUserId);
    if (isSuperAdmin) {
      return true;
    }

    // Admin/HR can always approve
    const isAdmin = await this.hasAdminRole(approverUserId, leave.tenantId);
    const isHR = await this.hasHRRole(approverUserId, leave.tenantId);
    if (isAdmin || isHR) {
      return true;
    }

    // Resolve who should approve this leave
    const expectedApproverUserId = await this.resolveLeaveApprover(
      leave.userId,
      leave.tenantId,
    );

    // Only the expected approver can approve
    return expectedApproverUserId === approverUserId;
  }

  /**
   * Find first HR user in tenant
   */
  private async findHRUserId(tenantId: string): Promise<string | null> {
    // Find HR role (system or tenant-specific)
    const hrRole = await this.prisma.role.findFirst({
      where: {
        name: ROLES.HR,
        OR: [{ tenantId }, { tenantId: null }],
        isDelete: false,
      },
    });

    if (!hrRole) {
      return null;
    }

    // Find first user with HR role in the tenant
    const userRole = await this.prisma.userRole.findFirst({
      where: {
        roleId: hrRole.id,
        tenantId,
        isDelete: false,
        user: {
          isDelete: false,
          isActive: true,
        },
      },
      include: {
        user: true,
      },
    });

    return userRole?.user.id || null;
  }

  /**
   * Find first Admin user in tenant (TENANT_ADMIN or ADMIN)
   */
  private async findAdminUserId(tenantId: string): Promise<string | null> {
    const adminRoles = [ROLES.ADMIN, ROLES.TENANT_ADMIN];

    // Try each admin role in order
    for (const roleName of adminRoles) {
      const adminRole = await this.prisma.role.findFirst({
        where: {
          name: roleName,
          OR: [{ tenantId }, { tenantId: null }],
          isDelete: false,
        },
      });

      if (adminRole) {
        const userRole = await this.prisma.userRole.findFirst({
          where: {
            roleId: adminRole.id,
            tenantId,
            isDelete: false,
            user: {
              isDelete: false,
              isActive: true,
            },
          },
          include: {
            user: true,
          },
        });

        if (userRole?.user.id) {
          return userRole.user.id;
        }
      }
    }

    return null;
  }
}

