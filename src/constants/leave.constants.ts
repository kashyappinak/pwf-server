export const LEAVE_MESSAGES = {
  AUTHENTICATION_REQUIRED: 'Authentication required',
  UNAUTHORIZED_TO_VIEW_BALANCE: 'Unauthorized to view this balance',
  LEAVE_TYPE_REQUIRED: 'Leave type is required',
  CAN_ONLY_APPLY_FOR_SELF: 'You can only apply for leave on your own behalf',
  INSUFFICIENT_HIERARCHY:
    'You do not have sufficient role hierarchy to approve/reject this leave request',
} as const;

export type LeaveMessage = (typeof LEAVE_MESSAGES)[keyof typeof LEAVE_MESSAGES];
