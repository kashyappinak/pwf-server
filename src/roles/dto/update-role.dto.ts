import { z } from 'zod';

export const updateRoleSchema = z.object({
  name: z
    .string('Name must be text')
    .min(1, 'Name cannot be empty. Please enter a valid role name.')
    .max(100, 'Role name must be less than 100 characters.')
    .optional(),
  description: z
    .string('Description must be text')
    .max(500, 'Description must be less than 500 characters.')
    .optional()
    .nullable(),
});

export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
