import { z } from 'zod';

export const updateLeaveStatusSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED'], {
      message: 'Status must be either APPROVED or REJECTED',
    }),
    rejectedReason: z.string('Rejected reason must be a string').optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'REJECTED' && !data.rejectedReason) {
        return false;
      }
      return true;
    },
    {
      message: 'Rejected reason is required when status is REJECTED',
      path: ['rejectedReason'],
    },
  );

export type UpdateLeaveStatusDto = z.infer<typeof updateLeaveStatusSchema>;
