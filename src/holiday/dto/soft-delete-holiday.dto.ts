import { z } from 'zod';

export const softDeleteHolidaySchema = z.object({
  isDelete: z
    .boolean('isDelete must be true or false')
    .refine((val) => val === true, 'isDelete must be true for soft delete'),
  deletedAt: z
    .string('deletedAt must be a valid date string')
    .datetime('deletedAt must be a valid ISO datetime string')
    .optional(),
  deletedBy: z
    .string('deletedBy must be a string')
    .uuid('deletedBy must be a valid UUID')
    .optional(),
});

export type SoftDeleteHolidayDto = z.infer<typeof softDeleteHolidaySchema>;
