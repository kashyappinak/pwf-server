import { z } from 'zod';

export const updateLeaveBalanceSchema = z.object({
  totalBalance: z
    .number('Total balance must be a number')
    .nonnegative('Total balance cannot be negative')
    .optional(),
});

export type UpdateLeaveBalanceDto = z.infer<typeof updateLeaveBalanceSchema>;
