import { z } from 'zod';

export const createTenantSchema = z.object({
  name: z
    .string('Name must be text')
    .min(1, 'Name is required. Please enter the tenant name.'),
  email: z
    .string('Email must be text')
    .min(1, 'Email is required. Please enter a valid email address.')
    .email(
      'Invalid email format. Please enter a valid email address (e.g., contact@example.com).',
    ),
  contactNumber: z.string('Contact number must be text').optional(),
  address: z.string('Address must be text').optional(),
  city: z.string('City must be text').optional(),
  state: z.string('State must be text').optional(),
  country: z.string('Country must be text').optional(),
  zipCode: z.string('Zip code must be text').optional(),
  isActive: z.boolean('isActive must be a boolean').optional(),
});

export type CreateTenantDto = z.infer<typeof createTenantSchema>;
