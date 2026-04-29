/**
 * Logger Utilities
 */

import { Logger } from '@nestjs/common';

export function createLogger(context: string): Logger {
  return new Logger(context);
}

export function logError(logger: Logger, error: Error, context?: string): void {
  logger.error(
    {
      message: error.message,
      stack: error.stack,
      context: context || 'Unknown',
    },
    error.stack,
  );
}

