import { z } from 'zod';

export const updateTeamSchema = z.object({
  name: z
    .string('Name must be a string')
    .min(1, 'Name is required. Please provide a valid team name.')
    .optional(),
  description: z.string('Description must be a string').optional().nullable(),
  leaderId: z
    .string('Leader ID must be a string')
    .uuid('Leader ID must be a valid UUID')
    .optional()
    .nullable(),
  isActive: z.boolean('Is Active must be true or false').optional(),
});

export type UpdateTeamDto = z.infer<typeof updateTeamSchema>;
