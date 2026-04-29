import { z } from 'zod';
import { successResponseSchema, paginatedResponseSchema } from '../../common/dto/success-response.dto';

// Holiday response data schema
export const holidayResponseDataSchema = z.object({
  id: z.string(),
  name: z.string(),
  date: z.string(), // YYYY-MM-DD format
  isTentative: z.boolean(),
  tenantId: z.string().nullable().optional(),
});

// Single holiday response schema
export const singleHolidayResponseSchema = successResponseSchema(
  holidayResponseDataSchema,
);

// Paginated holidays response schema
export const paginatedHolidaysResponseSchema = paginatedResponseSchema(
  holidayResponseDataSchema,
);

// Multiple holidays response schema (non-paginated)
export const multipleHolidaysResponseSchema = successResponseSchema(
  z.array(holidayResponseDataSchema),
);

// Export types
export type HolidayResponseData = z.infer<typeof holidayResponseDataSchema>;
export type SingleHolidayResponse = z.infer<typeof singleHolidayResponseSchema>;
export type PaginatedHolidaysResponse = z.infer<
  typeof paginatedHolidaysResponseSchema
>;
export type MultipleHolidaysResponse = z.infer<
  typeof multipleHolidaysResponseSchema
>;
