import { z } from 'zod';

export const createTeamSchema = z.object({
  name: z
    .string('Name must be a string')
    .min(1, 'Name is required. Please provide a valid team name.'),
  description: z.string('Description must be a string').optional().nullable(),
  leaderId: z
    .string('Leader ID must be a string')
    .uuid('Leader ID must be a valid UUID')
    .optional()
    .nullable(),
});

export type CreateTeamDto = z.infer<typeof createTeamSchema>;
