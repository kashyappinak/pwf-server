import { z } from 'zod';
import { LeaveType } from '@prisma/client';

export const createLeaveBalanceSchema = z.object({
  userId: z.string('User ID must be a string').min(1, 'User ID is required'),
  leaveType: z.nativeEnum(LeaveType, {
    message: 'Invalid leave type',
  }),
  totalBalance: z.coerce
    .number('Total balance must be a number')
    .nonnegative('Total balance cannot be negative'),
});

export type CreateLeaveBalanceDto = z.infer<typeof createLeaveBalanceSchema>;
