export class ErrorResponseDto {
  success: boolean;
  statusCode: number;
  message: string;
  error?: string;
  errors?: Array<{ field: string; message: string }>;
  timestamp: string;
  path: string;
  method: string;
  requestId?: string;

  constructor(
    statusCode: number,
    message: string,
    path: string,
    method: string,
    error?: string,
    errors?: Array<{ field: string; message: string }>,
    requestId?: string,
  ) {
    this.success = false;
    this.statusCode = statusCode;
    this.message = message;
    this.error = error;
    this.errors = errors;
    this.timestamp = new Date().toISOString();
    this.path = path;
    this.method = method;
    this.requestId = requestId;
  }
}
