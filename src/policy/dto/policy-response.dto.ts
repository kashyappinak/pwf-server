import { z } from 'zod';
import {
  successResponseSchema,
  paginatedResponseSchema,
} from '../../common/dto/success-response.dto';

// Policy response data schema
export const policyResponseDataSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable().optional(),
  fileName: z.string(),
  filePath: z.string(),
  fileSize: z.number(),
  mimeType: z.string(),
  tenantId: z.string(),
  tenantName: z.string(),
  createdBy: z.string(),
  createdAt: z.string(),
  updatedBy: z.string(),
  updatedAt: z.string(),
  deletedBy: z.string(),
  deletedAt: z.string().nullable().optional(),
  isDelete: z.boolean(),
});

// Single policy response schema
export const singlePolicyResponseSchema = successResponseSchema(
  policyResponseDataSchema,
);

// Paginated policies response schema
export const paginatedPoliciesResponseSchema = paginatedResponseSchema(
  policyResponseDataSchema,
);

// Multiple policies response schema (non-paginated)
export const multiplePoliciesResponseSchema = successResponseSchema(
  z.array(policyResponseDataSchema),
);

// Export types
export type PolicyResponseData = z.infer<typeof policyResponseDataSchema>;
export type SinglePolicyResponse = z.infer<typeof singlePolicyResponseSchema>;
export type PaginatedPoliciesResponse = z.infer<
  typeof paginatedPoliciesResponseSchema
>;
export type MultiplePoliciesResponse = z.infer<
  typeof multiplePoliciesResponseSchema
>;
