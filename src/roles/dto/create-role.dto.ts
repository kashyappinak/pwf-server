import { z } from 'zod';

export const createRoleSchema = z.object({
  tenantId: z
    .string('Tenant ID must be text')
    .uuid('Tenant ID must be a valid UUID'),
  name: z
    .string('Name must be text')
    .min(1, 'Name cannot be empty. Please enter a valid role name.')
    .max(100, 'Role name must be less than 100 characters.')
    .trim(),
  description: z
    .string('Description must be text')
    .max(500, 'Description must be less than 500 characters.')
    .optional()
    .nullable(),
});

export type CreateRoleDto = z.infer<typeof createRoleSchema>;


