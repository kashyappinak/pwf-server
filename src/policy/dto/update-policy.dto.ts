import { z } from 'zod';

export const updatePolicySchema = z.object({
  title: z
    .string('Title must be a string')
    .min(1, 'Title is required. Please provide a valid policy title.')
    .optional(),
  description: z.string('Description must be a string').optional(),
});

export type UpdatePolicyDto = z.infer<typeof updatePolicySchema>;
