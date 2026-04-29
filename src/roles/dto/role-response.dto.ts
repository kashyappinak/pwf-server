import { z } from 'zod';

// Permission schema for role response
export const rolePermissionSchema = z.object({
  id: z.string(),
  name: z.string(),
  resource: z.string(),
  action: z.string(),
  description: z.string().nullable().optional(),
  tenantId: z.string().nullable().optional(),
});

// Role response schema
export const roleResponseSchema = z.object({
  id: z.string(),
  tenantId: z.string().nullable().optional(),
  name: z.string(),
  description: z.string().nullable().optional(),
  isSystem: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Role with permissions response schema
export const roleWithPermissionsResponseSchema = z.object({
  role: roleResponseSchema,
  permissions: z.array(rolePermissionSchema),
  defaultPermissions: z.array(rolePermissionSchema).optional(),
});

// Role list response schema
export const roleListResponseSchema = z.array(roleResponseSchema);

// Single role response wrapper
export const singleRoleResponseSchema = z.object({
  success: z.boolean(),
  data: roleResponseSchema,
});

// Role with permissions response wrapper
export const roleWithPermissionsResponseWrapperSchema = z.object({
  success: z.boolean(),
  data: roleWithPermissionsResponseSchema,
});

// Multiple roles response wrapper
export const multipleRolesResponseSchema = z.object({
  success: z.boolean(),
  data: roleListResponseSchema,
});

// Available permissions response wrapper
export const availablePermissionsResponseSchema = z.object({
  success: z.boolean(),
  data: z.array(rolePermissionSchema),
});

// Assign permissions response wrapper
export const assignPermissionsResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: roleWithPermissionsResponseSchema,
});

// Export types
export type RolePermissionResponse = z.infer<typeof rolePermissionSchema>;
export type RoleResponse = z.infer<typeof roleResponseSchema>;
export type RoleWithPermissionsResponse = z.infer<
  typeof roleWithPermissionsResponseSchema
>;
export type RoleListResponse = z.infer<typeof roleListResponseSchema>;
export type SingleRoleResponse = z.infer<typeof singleRoleResponseSchema>;
export type RoleWithPermissionsResponseWrapper = z.infer<
  typeof roleWithPermissionsResponseWrapperSchema
>;
export type MultipleRolesResponse = z.infer<typeof multipleRolesResponseSchema>;
export type AvailablePermissionsResponse = z.infer<
  typeof availablePermissionsResponseSchema
>;
export type AssignPermissionsResponse = z.infer<
  typeof assignPermissionsResponseSchema
>;
