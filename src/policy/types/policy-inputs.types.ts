// Custom input for create route
export interface CreatePolicyInput {
  title: string;
  description?: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
}

// Custom input for update route
export interface UpdatePolicyInput {
  title?: string;
  description?: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
}
