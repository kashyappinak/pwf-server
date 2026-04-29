import { z } from 'zod';

export const createHolidaySchema = z.object({
  name: z
    .string('Name must be a string')
    .min(1, 'Name is required. Please provide a valid holiday name.'),
  date: z.coerce.date({
    message: 'Date must be a valid date',
  }),
  isTentative: z
    .boolean({
      message: 'isTentative must be a boolean',
    })
    .default(false)
    .optional(),
});

export type CreateHolidayDto = z.infer<typeof createHolidaySchema>;
