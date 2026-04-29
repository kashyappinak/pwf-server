// Custom input for create route
export interface CreateHolidayInput {
  name: string;
  date: Date;
  isTentative?: boolean;
}

// Custom input for update route
export interface UpdateHolidayInput {
  name?: string;
  date?: Date;
  isTentative?: boolean;
}
