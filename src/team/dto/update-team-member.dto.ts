import { z } from 'zod';

export const updateTeamMemberSchema = z.object({
  isLeader: z.boolean('Is Leader must be true or false').optional(),
  teamLeaderId: z
    .string('Team Leader ID must be a string')
    .uuid('Team Leader ID must be a valid UUID')
    .optional()
    .nullable(),
});

export type UpdateTeamMemberDto = z.infer<typeof updateTeamMemberSchema>;
