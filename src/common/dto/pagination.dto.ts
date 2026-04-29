import { z } from 'zod';
import { DEFAULT_PAGE, DEFAULT_LIMIT, MAX_LIMIT } from '../../constants';

/**
 * Common Pagination Query DTO Schema
 * This can be extended in specific DTOs for additional query parameters
 */
export const paginationQuerySchema = z.object({
  page: z.coerce
    .number({ message: 'page must be a number' })
    .int('page must be an integer')
    .min(1, 'page must be at least 1')
    .default(DEFAULT_PAGE)
    .optional(),
  limit: z.coerce
    .number({ message: 'limit must be a number' })
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(MAX_LIMIT, `limit must not exceed ${MAX_LIMIT}`)
    .default(DEFAULT_LIMIT)
    .optional(),
});

/**
 * Pagination Query DTO Type
 */
export type PaginationQueryDto = z.infer<typeof paginationQuerySchema>;

/**
 * Helper function to extend pagination schema with additional fields
 * @example
 * const querySchema = paginationQuerySchema.extend({
 *   search: z.string().optional(),
 *   status: z.enum(['active', 'inactive']).optional(),
 * });
 */
export const createPaginatedQuerySchema = <T extends z.ZodRawShape>(
  additionalFields: T,
) => paginationQuerySchema.extend(additionalFields);
