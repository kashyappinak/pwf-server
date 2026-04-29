import { z } from 'zod';
import {
  successResponseSchema,
  paginatedResponseSchema,
} from '../../common/dto/success-response.dto';

// User schema for leave response
export const leaveUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  tenantId: z.string(),
});

// Leave response data schema
export const leaveResponseDataSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  userId: z.string(),
  leaveType: z.enum(['PAID', 'UNPAID', 'MENSTRUAL', 'SICK']),
  startDate: z.string(), // ISO date string
  endDate: z.string(), // ISO date string
  days: z.number(),
  reason: z.string().nullable().optional(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  approvedBy: z.string().nullable().optional(),
  approvedAt: z.string().nullable().optional(), // ISO date string
  rejectedReason: z.string().nullable().optional(),
  createdAt: z.string(), // ISO date string
  updatedAt: z.string(), // ISO date string
  user: leaveUserSchema,
});

// Single leave response schema
export const singleLeaveResponseSchema = successResponseSchema(
  leaveResponseDataSchema,
);

// Paginated leaves response schema
export const paginatedLeavesResponseSchema = paginatedResponseSchema(
  leaveResponseDataSchema,
);

// Multiple leaves response schema (non-paginated)
export const multipleLeavesResponseSchema = successResponseSchema(
  z.array(leaveResponseDataSchema),
);

// Export types
export type LeaveUserResponseData = z.infer<typeof leaveUserSchema>;
export type LeaveResponseData = z.infer<typeof leaveResponseDataSchema>;
export type SingleLeaveResponse = z.infer<typeof singleLeaveResponseSchema>;
export type PaginatedLeavesResponse = z.infer<
  typeof paginatedLeavesResponseSchema
>;
export type MultipleLeavesResponse = z.infer<
  typeof multipleLeavesResponseSchema
>;








