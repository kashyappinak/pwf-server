// Single consolidated payload type for all holiday operations
export interface HolidayPayload {
  id: string;
  tenantId: string;
  name: string;
  date: Date;
  isTentative: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Type aliases for backward compatibility (can be removed if not needed elsewhere)
export type FindAllHolidayPayload = HolidayPayload;
export type FindOneHolidayPayload = HolidayPayload;
export type CreateHolidayPayload = HolidayPayload;
export type UpdateHolidayPayload = HolidayPayload;
export type RemoveHolidayPayload = HolidayPayload;
