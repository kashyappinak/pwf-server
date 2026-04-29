import { z } from 'zod';

export const updateUserSchema = z.object({
  name: z
    .string('Name must be text')
    .min(1, 'Name cannot be empty. Please enter a valid name.')
    .optional(),
  email: z
    .string('Email must be text')
    .min(1, 'Email cannot be empty. Please enter a valid email address.')
    .email(
      'Invalid email format. Please enter a valid email address (e.g., user@example.com).',
    )
    .optional(),
  password: z
    .string('Password must be text')
    .min(1, 'Password cannot be empty. Please enter a password.')
    .min(
      6,
      'Password must be at least 6 characters long. Please enter a longer password.',
    )
    .optional(),
  isActive: z.boolean('Is Active must be true or false').optional(),
  roleIds: z
    .array(
      z.string('Role ID must be a string').min(1, 'Role ID cannot be empty'),
      'Role IDs must be an array',
    )
    .optional(),
  // Soft delete fields
  isDelete: z.boolean('isDelete must be true or false').optional(),
  deletedBy: z
    .string('deletedBy must be a string')
    .uuid('deletedBy must be a valid UUID')
    .optional(),
  deletedAt: z
    .string('deletedAt must be a valid date string')
    .datetime('deletedAt must be a valid ISO datetime string')
    .optional(),
});

export type UpdateUserDto = z.infer<typeof updateUserSchema>;
