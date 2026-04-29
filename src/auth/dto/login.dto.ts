import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string('Email must be text')
    .min(1, 'Email is required. Please enter your email address.')
    .email(
      'Invalid email format. Please enter a valid email address (e.g., user@example.com).',
    ),
  password: z
    .string('Password must be text')
    .min(1, 'Password is required. Please enter your password.')
    .min(
      6,
      'Password must be at least 6 characters long. Please enter a longer password.',
    ),
  rememberMe: z.boolean('Remember me must be true or false').optional(),
});

export type LoginDto = z.infer<typeof loginSchema>;
