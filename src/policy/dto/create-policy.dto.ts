import { z } from 'zod';

export const createPolicySchema = z.object({
  title: z
    .string('Title must be a string')
    .min(1, 'Title is required. Please provide a valid policy title.'),
  description: z.string('Description must be a string').optional(),
});

export type CreatePolicyDto = z.infer<typeof createPolicySchema>;
