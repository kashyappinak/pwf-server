import { z } from 'zod';

// User role schema
export const userRoleSchema = z.object({
  id: z.string(),
  roleId: z.string(),
  assignedAt: z.date(),
  role: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable().optional(),
    isSystem: z.boolean(),
    tenantId: z.string().nullable().optional(),
  }),
});

// Tenant schema for user response
export const tenantSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable().optional(),
  contactNumber: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  zipCode: z.string().nullable().optional(),
  isActive: z.boolean(),
});

// User response schema
export const userResponseSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  name: z.string(),
  email: z.string(),
  isActive: z.boolean(),
  lastLogin: z.date().nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  tenant: tenantSchema,
  userRoles: z.array(userRoleSchema),
});

// User list response schema
export const userListResponseSchema = z.array(userResponseSchema);

// Single user response wrapper
export const singleUserResponseSchema = z.object({
  success: z.boolean(),
  data: userResponseSchema,
});

// Multiple users response wrapper
export const multipleUsersResponseSchema = z.object({
  success: z.boolean(),
  data: userListResponseSchema,
});

// Export types
export type UserRoleResponse = z.infer<typeof userRoleSchema>;
export type TenantResponse = z.infer<typeof tenantSchema>;
export type UserResponse = z.infer<typeof userResponseSchema>;
export type UserListResponse = z.infer<typeof userListResponseSchema>;
export type SingleUserResponse = z.infer<typeof singleUserResponseSchema>;
export type MultipleUsersResponse = z.infer<typeof multipleUsersResponseSchema>;
