import { z } from 'zod';

export const teamMemberHierarchySchema = z.object({
  id: z.string(),
  userId: z.string(),
  teamId: z.string(),
  teamLeaderId: z.string().nullable(),
  isLeader: z.boolean(),
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
  }),
  children: z.array(z.any()).optional(), // Recursive type
});

export type TeamMemberHierarchy = z.infer<typeof teamMemberHierarchySchema>;

export const teamHierarchyResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    team: z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      tenantId: z.string(),
    }),
    hierarchy: z.array(teamMemberHierarchySchema),
  }),
});

export type TeamHierarchyResponse = z.infer<typeof teamHierarchyResponseSchema>;
