import { z } from 'zod';
import {
  successResponseSchema,
  paginatedResponseSchema,
} from '../../common/dto/success-response.dto';

// User schema for leave balance response
export const leaveBalanceUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  tenantId: z.string(),
});

// Leave balance response data schema
export const leaveBalanceResponseDataSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  userId: z.string(),
  leaveType: z.enum(['PAID', 'UNPAID', 'MENSTRUAL', 'SICK']),
  totalBalance: z.number(),
  approvedBalance: z.number(),
  pendingBalance: z.number(),
  createdAt: z.string(), // ISO date string
  updatedAt: z.string(), // ISO date string
  user: leaveBalanceUserSchema,
});

// Single leave balance response schema
export const singleLeaveBalanceResponseSchema = successResponseSchema(
  leaveBalanceResponseDataSchema,
);

// Paginated leave balances response schema
export const paginatedLeaveBalancesResponseSchema = paginatedResponseSchema(
  leaveBalanceResponseDataSchema,
);

// Multiple leave balances response schema (non-paginated)
export const multipleLeaveBalancesResponseSchema = successResponseSchema(
  z.array(leaveBalanceResponseDataSchema),
);

// Current balance response
export const currentBalanceResponseSchema = successResponseSchema(
  z.object({
    userId: z.string(),
    leaveType: z.enum(['PAID', 'UNPAID', 'MENSTRUAL', 'SICK']),
    availableBalance: z.number(),
  }),
);

// Export types
export type LeaveBalanceUserResponseData = z.infer<
  typeof leaveBalanceUserSchema
>;
export type LeaveBalanceResponseData = z.infer<
  typeof leaveBalanceResponseDataSchema
>;
export type SingleLeaveBalanceResponse = z.infer<
  typeof singleLeaveBalanceResponseSchema
>;
export type PaginatedLeaveBalancesResponse = z.infer<
  typeof paginatedLeaveBalancesResponseSchema
>;
export type MultipleLeaveBalancesResponse = z.infer<
  typeof multipleLeaveBalancesResponseSchema
>;
export type CurrentBalanceResponse = z.infer<typeof currentBalanceResponseSchema>;
