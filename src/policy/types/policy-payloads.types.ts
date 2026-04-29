// Single consolidated payload type for all policy operations
export interface PolicyPayload {
  id: string;
  tenantId: string;
  tenantName: string;
  title: string;
  description: string | null;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  createdBy: string;
  createdAt: Date;
  updatedBy: string;
  updatedAt: Date;
  deletedBy: string;
  deletedAt: Date | null;
  isDelete: boolean;
}

// Type aliases for backward compatibility (can be removed if not needed elsewhere)
export type FindAllPolicyPayload = PolicyPayload;
export type FindOnePolicyPayload = PolicyPayload;
export type CreatePolicyPayload = PolicyPayload;
export type UpdatePolicyPayload = PolicyPayload;
export type RemovePolicyPayload = PolicyPayload;
