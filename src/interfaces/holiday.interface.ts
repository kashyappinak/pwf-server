/**
 * Holiday Interfaces
 */

import type { HolidayPayload } from '../holiday/types';
import type { HolidayResponseData } from '../holiday/dto/holiday-response.dto';

// Re-export for backward compatibility
export type { HolidayPayload };

// Re-export response types from DTOs for convenience
export type {
  SingleHolidayResponse,
  PaginatedHolidaysResponse,
  MultipleHolidaysResponse,
} from '../holiday/dto/holiday-response.dto';

// Re-export HolidayResponseData
export type { HolidayResponseData };

// Legacy interface - use SingleHolidayResponse or PaginatedHolidaysResponse instead
export interface HolidayResponse {
  success: true;
  data: HolidayResponseData | HolidayResponseData[];
}
