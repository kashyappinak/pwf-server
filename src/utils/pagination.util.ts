/**
 * Pagination Utilities
 * Reusable pagination functions for all APIs
 */

import type { PaginationQueryDto } from '../common/dto/pagination.dto';
import { MAX_LIMIT } from '../constants';

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

/**
 * Get pagination parameters from query DTO
 * @param query - Pagination query DTO (from PaginationQueryDto or extended)
 * @param maxLimit - Maximum allowed limit (defaults to MAX_LIMIT constant)
 * @returns Object with skip, take, page, and limit for Prisma queries
 */
export function getPaginationParams(
  query: PaginationQueryDto,
  maxLimit = MAX_LIMIT,
): { skip: number; take: number; page: number; limit: number } {
  const currentPage = query.page && query.page > 0 ? query.page : 1;
  const currentLimit =
    query.limit && query.limit > 0 ? Math.min(query.limit, maxLimit) : 10;

  return {
    skip: (currentPage - 1) * currentLimit,
    take: currentLimit,
    page: currentPage,
    limit: currentLimit,
  };
}

/**
 * Get pagination parameters from individual page and limit values
 * @param page - Page number (optional)
 * @param limit - Items per page (optional)
 * @param maxLimit - Maximum allowed limit (defaults to MAX_LIMIT constant)
 * @returns Object with skip, take, page, and limit for Prisma queries
 */
export function getPaginationParamsFromValues(
  page?: number,
  limit?: number,
  maxLimit = MAX_LIMIT,
): { skip: number; take: number; page: number; limit: number } {
  const currentPage = page && page > 0 ? page : 1;
  const currentLimit = limit && limit > 0 ? Math.min(limit, maxLimit) : 10;

  return {
    skip: (currentPage - 1) * currentLimit,
    take: currentLimit,
    page: currentPage,
    limit: currentLimit,
  };
}

/**
 * Calculate pagination metadata
 * @param total - Total number of items
 * @param page - Current page number
 * @param limit - Items per page
 * @returns Pagination metadata object
 */
export function getPaginationMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMeta {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

/**
 * Build a paginated response in the standard format
 * @param data - Array of data items
 * @param total - Total number of items
 * @param page - Current page number
 * @param limit - Items per page
 * @returns Paginated response with data and metadata
 */
export function buildPaginatedResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResponse<T> {
  return {
    data,
    meta: getPaginationMeta(total, page, limit),
  };
}

/**
 * Build a paginated API response in the standard format (with success flag)
 * This matches the format used in controllers (success, data, pagination)
 * @param data - Array of data items
 * @param total - Total number of items
 * @param page - Current page number
 * @param limit - Items per page
 * @returns Paginated API response
 */
export function buildPaginatedApiResponse<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
) {
  const meta = getPaginationMeta(total, page, limit);

  return {
    success: true as const,
    data,
    pagination: {
      page: meta.page,
      limit: meta.limit,
      total: meta.total,
      totalPages: meta.totalPages,
    },
  };
}
