import { z } from 'zod';

export const createTeamMemberSchema = z.object({
  userId: z
    .string('User ID must be a string')
    .uuid('User ID must be a valid UUID')
    .min(1, 'User ID is required. Please provide a valid user ID.'),
  isLeader: z
    .boolean('Is Leader must be true or false')
    .default(false)
    .optional(),
  teamLeaderId: z
    .string('Team Leader ID must be a string')
    .uuid('Team Leader ID must be a valid UUID')
    .optional()
    .nullable(),
});

export type CreateTeamMemberDto = z.infer<typeof createTeamMemberSchema>;
