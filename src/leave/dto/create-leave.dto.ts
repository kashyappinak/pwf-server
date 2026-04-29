import { z } from 'zod';

export const createLeaveSchema = z
  .object({
    userId: z
      .string('User ID must be a string')
      .min(1, 'User ID is required. Please provide a valid user ID.')
      .optional(), // Optional because user can apply for themselves
    leaveType: z.enum(['PAID', 'UNPAID', 'MENSTRUAL', 'SICK'], {
      message: 'Leave type must be one of: PAID, UNPAID, MENSTRUAL, SICK',
    }),
    startDate: z.coerce.date({
      message: 'Start date must be a valid date',
    }),
    endDate: z.coerce.date({
      message: 'End date must be a valid date',
    }),
    reason: z.string('Reason must be a string').optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be greater than or equal to start date',
    path: ['endDate'],
  });

export type CreateLeaveDto = z.infer<typeof createLeaveSchema>;
