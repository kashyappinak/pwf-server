/**
 * Team-related payload types for service layer
 */

export interface TeamMemberHierarchyNode {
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
  children?: TeamMemberHierarchyNode[];
}

export interface TeamHierarchyPayload {
  team: {
    id: string;
    name: string;
    description: string | null;
    tenantId: string;
  };
  hierarchy: TeamMemberHierarchyNode[];
}
