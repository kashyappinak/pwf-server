import { z } from 'zod';

export const updateHolidaySchema = z.object({
  name: z
    .string('Name must be a string')
    .min(1, 'Name is required. Please provide a valid holiday name.')
    .optional(),
  date: z.coerce
    .date({
      message: 'Date must be a valid date',
    })
    .optional(),
  isTentative: z
    .boolean({
      message: 'isTentative must be a boolean',
    })
    .optional(),
});

export type UpdateHolidayDto = z.infer<typeof updateHolidaySchema>;
