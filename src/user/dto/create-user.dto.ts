import { z } from 'zod';

export const createUserSchema = z.object({
  tenantId: z
    .string('Tenant ID must be a string')
    .min(1, 'Tenant ID is required. Please provide a valid tenant ID.'),
  name: z
    .string('Name must be text')
    .min(1, "Name is required. Please enter the user's name."),
  email: z
    .string('Email must be text')
    .min(1, "Email is required. Please enter the user's email address.")
    .email(
      'Invalid email format. Please enter a valid email address (e.g., user@example.com).',
    ),
  password: z
    .string('Password must be text')
    .min(1, 'Password is required. Please enter a password.')
    .min(
      6,
      'Password must be at least 6 characters long. Please enter a longer password.',
    ),
  isActive: z
    .boolean('Is Active must be true or false')
    .optional()
    .default(true),
  roleIds: z
    .array(
      z.string('Role ID must be a string').min(1, 'Role ID cannot be empty'),
      'Role IDs must be an array',
    )
    .optional(),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
