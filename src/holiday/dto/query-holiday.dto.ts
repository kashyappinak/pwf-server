import { z } from 'zod';
import { createPaginatedQuerySchema } from '../../common/dto/pagination.dto';

/**
 * Query Holiday DTO Schema
 * Extends pagination schema with holiday-specific query filters
 */
export const queryHolidaySchema = createPaginatedQuerySchema({
  startDate: z.coerce
    .date({ message: 'startDate must be a valid date' })
    .optional(),
  sortBy: z
    .enum(['date', 'name', 'createdAt'], {
      message: 'sortBy must be one of: date, name, createdAt',
    })
    .default('date')
    .optional(),
  sortOrder: z
    .enum(['asc', 'desc'], {
      message: 'sortOrder must be either asc or desc',
    })
    .default('asc')
    .optional(),
});

export type QueryHolidayDto = z.infer<typeof queryHolidaySchema>;
