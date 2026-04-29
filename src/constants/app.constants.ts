export const API_PREFIX = 'api';
export const DEFAULT_PORT = 5000;
export const DEFAULT_TIMEZONE = 'UTC';

// Pagination defaults
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 10;
export const MAX_LIMIT = 100;

// JWT defaults
export const JWT_EXPIRATION = '24h';
export const JWT_REFRESH_EXPIRATION = '7d';

// Password requirements
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

// File upload limits
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'application/pdf',
];
