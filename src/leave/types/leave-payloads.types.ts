import { LeaveType, LeaveStatus, Prisma } from '@prisma/client';

// User info included in leave balance and leave payloads
export interface LeaveUserPayload {
  id: string;
  name: string;
  email: string;
  tenantId: string;
}

// Single consolidated payload type for all leave balance operations
export interface LeaveBalancePayload {
  id: string;
  tenantId: string;
  userId: string;
  leaveType: LeaveType;
  totalBalance: Prisma.Decimal;
  approvedBalance: Prisma.Decimal;
  pendingBalance: Prisma.Decimal;
  createdAt: Date;
  updatedAt: Date;
  user: LeaveUserPayload;
}

// Single consolidated payload type for all leave operations
export interface LeavePayload {
  id: string;
  tenantId: string;
  userId: string;
  leaveType: LeaveType;
  startDate: Date;
  endDate: Date;
  days: Prisma.Decimal;
  reason: string | null;
  status: LeaveStatus;
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: LeaveUserPayload;
}

// Type aliases for backward compatibility (can be removed if not needed elsewhere)
export type FindAllLeaveBalancePayload = LeaveBalancePayload;
export type FindOneLeaveBalancePayload = LeaveBalancePayload;
export type CreateLeaveBalancePayload = LeaveBalancePayload;
export type UpdateLeaveBalancePayload = LeaveBalancePayload;
export type RemoveLeaveBalancePayload = LeaveBalancePayload;

export type FindAllLeavePayload = LeavePayload;
export type FindOneLeavePayload = LeavePayload;
export type CreateLeavePayload = LeavePayload;
export type UpdateLeaveStatusPayload = LeavePayload;

