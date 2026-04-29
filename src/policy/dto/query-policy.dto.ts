import { z } from 'zod';
import { createPaginatedQuerySchema } from '../../common/dto/pagination.dto';

/**
 * Query Policy DTO Schema
 * Extends pagination schema with policy-specific query filters
 */
export const queryPolicySchema = createPaginatedQuerySchema({
  tenantId: z
    .string({ message: 'tenantId must be a string' })
    .uuid('tenantId must be a valid UUID')
    .optional(),
  search: z.string({ message: 'search must be a string' }).optional(),
  sortBy: z
    .enum(['title', 'createdAt', 'updatedAt'], {
      message: 'sortBy must be one of: title, createdAt, updatedAt',
    })
    .default('createdAt')
    .optional(),
  sortOrder: z
    .enum(['asc', 'desc'], {
      message: 'sortOrder must be either asc or desc',
    })
    .default('desc')
    .optional(),
});

export type QueryPolicyDto = z.infer<typeof queryPolicySchema>;
