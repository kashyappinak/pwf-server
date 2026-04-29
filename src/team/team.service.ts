/* eslint-disable @typescript-eslint/require-await */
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
import { prismaContextService } from '../prisma/prisma-context.service';
import type { TeamHierarchyPayload, TeamMemberHierarchyNode } from './types';
import type { CreateTeamDto } from './dto/create-team.dto';
import type { UpdateTeamDto } from './dto/update-team.dto';
import type { CreateTeamMemberDto } from './dto/create-team-member.dto';
import type { UpdateTeamMemberDto } from './dto/update-team-member.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class TeamService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get TeamMember by ID with tenant validation
   */
  async findTeamMemberById(
    id: string,
    tenantId?: string,
  ): Promise<{
    id: string;
    userId: string;
    teamId: string;
    teamLeaderId: string | null;
    isLeader: boolean;
    tenantId: string;
  }> {
    const teamMember = await this.prisma.teamMember.findFirst({
      where: {
        id,
        ...(tenantId && { tenantId }),
        isDelete: false,
      },
    });

    if (!teamMember) {
      throw new NotFoundException('Team member not found');
    }

    return teamMember;
  }

  /**
   * Get TeamMember by userId and teamId
   */
  async findTeamMemberByUserAndTeam(
    userId: string,
    teamId: string,
    tenantId?: string,
  ): Promise<{
    id: string;
    userId: string;
    teamId: string;
    teamLeaderId: string | null;
    isLeader: boolean;
    tenantId: string;
  } | null> {
    const teamMember = await this.prisma.teamMember.findFirst({
      where: {
        userId,
        teamId,
        ...(tenantId && { tenantId }),
        isDelete: false,
      },
    });

    return teamMember;
  }

  /**
   * Get all TeamMembers for a user (user can be in multiple teams)
   */
  async findTeamMembersByUser(
    userId: string,
    tenantId?: string,
  ): Promise<
    Array<{
      id: string;
      userId: string;
      teamId: string;
      teamLeaderId: string | null;
      isLeader: boolean;
      tenantId: string;
    }>
  > {
    return this.prisma.teamMember.findMany({
      where: {
        userId,
        ...(tenantId && { tenantId }),
        isDelete: false,
      },
    });
  }

  /**
   * Validate that teamLeaderId belongs to the same team
   */
  async validateTeamLeader(
    teamId: string,
    teamLeaderId: string,
    tenantId: string,
  ): Promise<void> {
    const leader = await this.prisma.teamMember.findFirst({
      where: {
        id: teamLeaderId,
        teamId,
        tenantId,
        isDelete: false,
      },
    });

    if (!leader) {
      throw new BadRequestException('Team leader must belong to the same team');
    }
  }

  /**
   * Check for circular hierarchy (prevent member from being their own ancestor)
   */
  async validateNoCircularHierarchy(
    teamMemberId: string,
    newLeaderId: string,
    tenantId: string,
  ): Promise<void> {
    // Get the current leader chain of the new leader
    const ancestorIds = new Set<string>();
    let currentLeaderId: string | null = newLeaderId;

    while (currentLeaderId) {
      // Check if we're trying to create a cycle
      if (currentLeaderId === teamMemberId) {
        throw new BadRequestException(
          'Circular hierarchy detected: cannot assign a descendant as leader',
        );
      }

      ancestorIds.add(currentLeaderId);

      // Get the parent of current leader
      const currentLeader = await this.prisma.teamMember.findFirst({
        where: {
          id: currentLeaderId,
          tenantId,
          isDelete: false,
        },
        select: { teamLeaderId: true },
      });

      if (!currentLeader) {
        break;
      }

      currentLeaderId = currentLeader.teamLeaderId;
    }

    // Also check if any descendants of teamMemberId include newLeaderId
    const descendantIds = new Set<string>();
    const stack: string[] = [teamMemberId];

    while (stack.length > 0) {
      const currentId = stack.pop()!;
      if (currentId === newLeaderId) {
        throw new BadRequestException(
          'Circular hierarchy detected: cannot assign a descendant as leader',
        );
      }

      descendantIds.add(currentId);

      const children = await this.prisma.teamMember.findMany({
        where: {
          teamLeaderId: currentId,
          tenantId,
          isDelete: false,
        },
        select: { id: true },
      });

      for (const child of children) {
        if (!descendantIds.has(child.id)) {
          stack.push(child.id);
        }
      }
    }
  }

  /**
   * Build hierarchy tree from flat list of team members
   */
  private buildHierarchyTree(
    members: Array<{
      id: string;
      userId: string;
      teamId: string;
      teamLeaderId: string | null;
      isLeader: boolean;
      user: {
        id: string;
        name: string;
        email: string;
      };
    }>,
  ): TeamMemberHierarchyNode[] {
    // Create a map for quick lookup
    const memberMap = new Map<
      string,
      TeamMemberHierarchyNode & { children?: TeamMemberHierarchyNode[] }
    >();

    // Initialize all members in the map
    for (const member of members) {
      memberMap.set(member.id, {
        id: member.id,
        userId: member.userId,
        teamId: member.teamId,
        teamLeaderId: member.teamLeaderId,
        isLeader: member.isLeader,
        user: member.user,
        children: [],
      });
    }

    // Build the tree structure
    const rootNodes: TeamMemberHierarchyNode[] = [];

    for (const member of members) {
      const node = memberMap.get(member.id)!;

      if (member.teamLeaderId) {
        // This member has a leader, add to leader's children
        const leader = memberMap.get(member.teamLeaderId);
        if (leader) {
          if (!leader.children) {
            leader.children = [];
          }
          leader.children.push(node);
        }
      } else {
        // This is a root node (no leader or isLeader = true)
        rootNodes.push(node);
      }
    }

    return rootNodes;
  }

  /**
   * Get full team hierarchy as a tree
   */
  async getTeamHierarchy(
    teamId: string,
    tenantId: string,
  ): Promise<TeamHierarchyPayload> {
    // Verify team exists
    const team = await this.prisma.team.findFirst({
      where: {
        id: teamId,
        tenantId,
        isDelete: false,
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    // Get all team members with user data
    const teamMembers = await this.prisma.teamMember.findMany({
      where: {
        teamId,
        tenantId,
        isDelete: false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: [{ isLeader: 'desc' }, { createdAt: 'asc' }],
    });

    // Build hierarchy tree
    const hierarchy = this.buildHierarchyTree(teamMembers);

    return {
      team: {
        id: team.id,
        name: team.name,
        description: team.description,
        tenantId: team.tenantId,
      },
      hierarchy,
    };
  }

  /**
   * Get subtree by leader TeamMember (all members under a specific leader)
   */
  async getLeaderSubtree(
    leaderTeamMemberId: string,
    tenantId: string,
  ): Promise<TeamMemberHierarchyNode | null> {
    // Get the leader team member
    const leader = await this.prisma.teamMember.findFirst({
      where: {
        id: leaderTeamMemberId,
        tenantId,
        isDelete: false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!leader) {
      throw new NotFoundException('Leader team member not found');
    }

    // Get all descendants recursively
    const getDescendants = async (
      parentId: string,
    ): Promise<TeamMemberHierarchyNode[]> => {
      const children = await this.prisma.teamMember.findMany({
        where: {
          teamLeaderId: parentId,
          tenantId,
          isDelete: false,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      const descendants: TeamMemberHierarchyNode[] = [];

      for (const child of children) {
        const childDescendants = await getDescendants(child.id);
        descendants.push({
          id: child.id,
          userId: child.userId,
          teamId: child.teamId,
          teamLeaderId: child.teamLeaderId,
          isLeader: child.isLeader,
          user: child.user,
          children: childDescendants.length > 0 ? childDescendants : undefined,
        });
      }

      return descendants;
    };

    const children = await getDescendants(leaderTeamMemberId);

    return {
      id: leader.id,
      userId: leader.userId,
      teamId: leader.teamId,
      teamLeaderId: leader.teamLeaderId,
      isLeader: leader.isLeader,
      user: leader.user,
      children: children.length > 0 ? children : undefined,
    };
  }

  /**
   * Get all descendant user IDs under a leader (for authorization checks)
   */
  async getDescendantUserIds(
    leaderTeamMemberId: string,
    tenantId: string,
  ): Promise<Set<string>> {
    const userIds = new Set<string>();

    const getDescendants = async (parentId: string): Promise<void> => {
      const children = await this.prisma.teamMember.findMany({
        where: {
          teamLeaderId: parentId,
          tenantId,
          isDelete: false,
        },
        select: {
          id: true,
          userId: true,
        },
      });

      for (const child of children) {
        userIds.add(child.userId);
        await getDescendants(child.id);
      }
    };

    await getDescendants(leaderTeamMemberId);
    return userIds;
  }

  /**
   * Check if a user is a descendant of a leader
   */
  async isDescendantOfLeader(
    memberUserId: string,
    leaderTeamMemberId: string,
    tenantId: string,
  ): Promise<boolean> {
    // Get the team member for the user
    const memberTeamMember = await this.prisma.teamMember.findFirst({
      where: {
        userId: memberUserId,
        tenantId,
        isDelete: false,
      },
    });

    if (!memberTeamMember) {
      return false;
    }

    // Walk up the hierarchy to check if leader is an ancestor
    let currentTeamMemberId: string | null = memberTeamMember.id;

    while (currentTeamMemberId) {
      const currentMember = await this.prisma.teamMember.findFirst({
        where: {
          id: currentTeamMemberId,
          tenantId,
          isDelete: false,
        },
        select: { teamLeaderId: true },
      });

      if (!currentMember) {
        break;
      }

      if (currentMember.teamLeaderId === leaderTeamMemberId) {
        return true;
      }

      currentTeamMemberId = currentMember.teamLeaderId;
    }

    return false;
  }

  /**
   * Get member count and leader for a team
   */
  async getTeamMemberCountAndLeader(teamId: string) {
    const [memberCount, leader] = await Promise.all([
      this.prisma.teamMember.count({
        where: {
          teamId,
          isDelete: false,
        },
      }),
      this.prisma.teamMember.findFirst({
        where: {
          teamId,
          isDelete: false,
          isLeader: true,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return {
      memberCount,
      leader: leader
        ? {
            id: leader.user.id,
            name: leader.user.name,
            email: leader.user.email,
          }
        : undefined,
    };
  }

  /**
   * Get all teams for a tenant
   */
  async findAllTeams(tenantId: string) {
    const teams = await this.prisma.team.findMany({
      where: {
        tenantId,
        isDelete: false,
      },
      include: {
        _count: {
          select: {
            teamMembers: {
              where: {
                isDelete: false,
              },
            },
          },
        },
        teamMembers: {
          where: {
            isDelete: false,
            isLeader: true,
          },
          take: 1,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return teams.map((team) => ({
      id: team.id,
      name: team.name,
      description: team.description,
      tenantId: team.tenantId,
      createdBy: team.createdBy,
      createdAt: team.createdAt,
      updatedBy: team.updatedBy,
      updatedAt: team.updatedAt,
      deletedBy: team.deletedBy,
      deletedAt: team.deletedAt,
      isDelete: team.isDelete,
      memberCount: team._count.teamMembers,
      leader: team.teamMembers[0]
        ? {
            id: team.teamMembers[0].user.id,
            name: team.teamMembers[0].user.name,
            email: team.teamMembers[0].user.email,
          }
        : undefined,
    }));
  }

  /**
   * Get team by ID
   */
  async findTeamById(teamId: string, tenantId: string) {
    const team = await this.prisma.team.findFirst({
      where: {
        id: teamId,
        tenantId,
        isDelete: false,
      },
      include: {
        teamMembers: {
          where: {
            isDelete: false,
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: [{ isLeader: 'desc' }, { createdAt: 'asc' }],
        },
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return team;
  }

  /**
   * Create a new team
   */
  async createTeam(data: CreateTeamDto, tenantId: string) {
    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.create({
        data: {
          name: data.name.trim(),
          description: data.description?.trim() || null,
          tenantId,
          ...(currentUserId && { createdBy: currentUserId }),
        },
      });

      // If leaderId is provided, create team member for the leader
      if (data.leaderId) {
        // Verify user exists and belongs to tenant
        const user = await tx.user.findFirst({
          where: {
            id: data.leaderId,
            tenantId,
            isDelete: false,
          },
        });

        if (!user) {
          throw new NotFoundException('Leader user not found');
        }

        // Check if user is already a member of this team
        const existingMember = await tx.teamMember.findFirst({
          where: {
            userId: data.leaderId,
            teamId: team.id,
            isDelete: false,
          },
        });

        if (existingMember) {
          throw new BadRequestException(
            'User is already a member of this team',
          );
        }

        await tx.teamMember.create({
          data: {
            tenantId,
            teamId: team.id,
            userId: data.leaderId,
            teamLeaderId: null,
            isLeader: true,
            ...(currentUserId && { createdBy: currentUserId }),
          },
        });
      }

      return team;
    });
  }

  /**
   * Update a team
   */
  async updateTeam(teamId: string, data: UpdateTeamDto, tenantId: string) {
    await this.findTeamById(teamId, tenantId);
    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      const updateData: Prisma.TeamUpdateInput = {
        ...(data.name && { name: data.name.trim() }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(currentUserId && { updatedBy: currentUserId }),
      };

      const team = await tx.team.update({
        where: { id: teamId },
        data: updateData,
      });

      // Handle leaderId update if provided
      if (data.leaderId !== undefined) {
        if (data.leaderId) {
          // Verify user exists
          const user = await tx.user.findFirst({
            where: {
              id: data.leaderId,
              tenantId,
              isDelete: false,
            },
          });

          if (!user) {
            throw new NotFoundException('Leader user not found');
          }

          // Find or create team member for leader
          let leaderMember = await tx.teamMember.findFirst({
            where: {
              userId: data.leaderId,
              teamId: team.id,
              isDelete: false,
            },
          });

          if (leaderMember) {
            // Update existing member to be leader
            leaderMember = await tx.teamMember.update({
              where: { id: leaderMember.id },
              data: {
                isLeader: true,
                teamLeaderId: null,
                ...(currentUserId && { updatedBy: currentUserId }),
              },
            });
          } else {
            // Create new leader member
            leaderMember = await tx.teamMember.create({
              data: {
                tenantId,
                teamId: team.id,
                userId: data.leaderId,
                teamLeaderId: null,
                isLeader: true,
                ...(currentUserId && { createdBy: currentUserId }),
              },
            });
          }
        }
        // If leaderId is null, we don't remove leaders - that should be done via member updates
      }

      return team;
    });
  }

  /**
   * Delete a team (soft delete)
   */
  async deleteTeam(teamId: string, tenantId: string) {
    const team = await this.findTeamById(teamId, tenantId);
    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      // Soft delete team members first
      await tx.teamMember.updateMany({
        where: {
          teamId: team.id,
          isDelete: false,
        },
        data: {
          isDelete: true,
          deletedAt: new Date(),
          ...(currentUserId && { deletedBy: currentUserId }),
        },
      });

      // Soft delete team
      const deletedTeam = await tx.team.update({
        where: { id: teamId },
        data: {
          isDelete: true,
          deletedAt: new Date(),
          ...(currentUserId && { deletedBy: currentUserId }),
        },
      });

      return deletedTeam;
    });
  }

  /**
   * Get all members of a team
   */
  async findTeamMembers(teamId: string, tenantId: string) {
    await this.findTeamById(teamId, tenantId);

    return this.prisma.teamMember.findMany({
      where: {
        teamId,
        tenantId,
        isDelete: false,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: [{ isLeader: 'desc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Add a member to a team
   */
  async createTeamMember(
    teamId: string,
    data: CreateTeamMemberDto,
    tenantId: string,
  ) {
    await this.findTeamById(teamId, tenantId);
    const currentUserId = prismaContextService.getUserId();

    return this.prisma.$transaction(async (tx) => {
      // Verify user exists and belongs to tenant
      const user = await tx.user.findFirst({
        where: {
          id: data.userId,
          tenantId,
          isDelete: false,
        },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      // Check if user is already a member
      const existingMember = await tx.teamMember.findFirst({
        where: {
          userId: data.userId,
          teamId,
          isDelete: false,
        },
      });

      if (existingMember) {
        throw new BadRequestException('User is already a member of this team');
      }

      // Validate teamLeaderId if provided
      if (data.teamLeaderId) {
        await this.validateTeamLeader(teamId, data.teamLeaderId, tenantId);
      }

      const teamMember = await tx.teamMember.create({
        data: {
          tenantId,
          teamId,
          userId: data.userId,
          teamLeaderId: data.teamLeaderId || null,
          isLeader: data.isLeader || false,
          ...(currentUserId && { createdBy: currentUserId }),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      // Validate no circular hierarchy (for new members, this only checks if leader is a descendant)
      if (data.teamLeaderId) {
        // For a new member, we just need to check that the leader isn't a descendant of this user
        // Since this is a new member, it can't have descendants yet, so we only check if the user
        // is already in the leader's chain (which shouldn't happen for new members)
        // The validation is mainly needed when updating existing members
      }

      return teamMember;
    });
  }

  /**
   * Update a team member
   */
  async updateTeamMember(
    teamId: string,
    userId: string,
    data: UpdateTeamMemberDto,
    tenantId: string,
  ) {
    await this.findTeamById(teamId, tenantId);
    const currentUserId = prismaContextService.getUserId();

    const teamMember = await this.prisma.teamMember.findFirst({
      where: {
        teamId,
        userId,
        tenantId,
        isDelete: false,
      },
    });

    if (!teamMember) {
      throw new NotFoundException('Team member not found');
    }

    return this.prisma.$transaction(async (tx) => {
      // Validate teamLeaderId if provided and changed
      if (
        data.teamLeaderId !== undefined &&
        data.teamLeaderId !== teamMember.teamLeaderId
      ) {
        if (data.teamLeaderId) {
          await this.validateTeamLeader(teamId, data.teamLeaderId, tenantId);
          await this.validateNoCircularHierarchy(
            teamMember.id,
            data.teamLeaderId,
            tenantId,
          );
        }
      }

      const updateData: Prisma.TeamMemberUpdateInput = {
        ...(data.isLeader !== undefined && { isLeader: data.isLeader }),
        ...(data.teamLeaderId !== undefined && {
          teamLeaderId: data.teamLeaderId || null,
        }),
        ...(currentUserId && { updatedBy: currentUserId }),
      };

      const updatedMember = await tx.teamMember.update({
        where: { id: teamMember.id },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return updatedMember;
    });
  }

  /**
   * Remove a member from a team
   */
  async deleteTeamMember(teamId: string, userId: string, tenantId: string) {
    await this.findTeamById(teamId, tenantId);
    const currentUserId = prismaContextService.getUserId();

    const teamMember = await this.prisma.teamMember.findFirst({
      where: {
        teamId,
        userId,
        tenantId,
        isDelete: false,
      },
    });

    if (!teamMember) {
      throw new NotFoundException('Team member not found');
    }

    return this.prisma.$transaction(async (tx) => {
      // Check if this member has children - if so, we need to handle them
      const children = await tx.teamMember.findMany({
        where: {
          teamLeaderId: teamMember.id,
          isDelete: false,
        },
      });

      if (children.length > 0) {
        // Update children to have no leader (or assign to another leader)
        // For now, we'll set their teamLeaderId to null
        await tx.teamMember.updateMany({
          where: {
            teamLeaderId: teamMember.id,
            isDelete: false,
          },
          data: {
            teamLeaderId: null,
            ...(currentUserId && { updatedBy: currentUserId }),
          },
        });
      }

      // Soft delete the team member
      const deletedMember = await tx.teamMember.update({
        where: { id: teamMember.id },
        data: {
          isDelete: true,
          deletedAt: new Date(),
          ...(currentUserId && { deletedBy: currentUserId }),
        },
      });

      return deletedMember;
    });
  }

  /**
   * Get teams where user is a member
   */
  async findMyTeams(userId: string, tenantId: string) {
    const teamMembers = await this.prisma.teamMember.findMany({
      where: {
        userId,
        tenantId,
        isDelete: false,
        team: {
          isDelete: false,
        },
      },
      select: {
        teamId: true,
      },
    });

    const teamIds = teamMembers.map((tm) => tm.teamId);

    const teams = await this.prisma.team.findMany({
      where: {
        id: { in: teamIds },
        isDelete: false,
      },
      include: {
        teamMembers: {
          where: {
            isDelete: false,
            isLeader: true,
          },
          take: 1,
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return teams;
  }
}
