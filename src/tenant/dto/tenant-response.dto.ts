import { z } from 'zod';

// Tenant response schema
export const tenantResponseSchema = z.object({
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
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Tenant list response schema
export const tenantListResponseSchema = z.array(tenantResponseSchema);

// Single tenant response wrapper
export const singleTenantResponseSchema = z.object({
  success: z.boolean(),
  data: tenantResponseSchema,
});

// Multiple tenants response wrapper
export const multipleTenantsResponseSchema = z.object({
  success: z.boolean(),
  data: tenantListResponseSchema,
});

// Export types
export type TenantResponse = z.infer<typeof tenantResponseSchema>;
export type TenantListResponse = z.infer<typeof tenantListResponseSchema>;
export type SingleTenantResponse = z.infer<typeof singleTenantResponseSchema>;
export type MultipleTenantsResponse = z.infer<
  typeof multipleTenantsResponseSchema
>;
