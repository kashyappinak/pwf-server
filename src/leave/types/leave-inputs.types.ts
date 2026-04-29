import { LeaveType, LeaveStatus } from '@prisma/client';

// Custom input for create leave balance route
export interface CreateLeaveBalanceInput {
  userId: string;
  leaveType: LeaveType;
  totalBalance: number;
}

// Custom input for update leave balance route
export interface UpdateLeaveBalanceInput {
  totalBalance?: number;
}

// Custom input for create leave route
export interface CreateLeaveInput {
  userId?: string;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  reason?: string;
}

// Custom input for update leave status route
export interface UpdateLeaveStatusInput {
  status: LeaveStatus;
  rejectedReason?: string;
}

