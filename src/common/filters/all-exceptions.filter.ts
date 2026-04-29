import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorResponseDto } from '../dto/error-response.dto';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred while processing your request.';
    let error = 'Internal Server Error';

    if (exception instanceof Error) {
      const isDevelopment = process.env.NODE_ENV !== 'production';

      if (isDevelopment) {
        message = exception.message || message;
      } else {
        message =
          'An unexpected error occurred. Please try again later. If the problem persists, please contact support.';
      }

      this.logger.error(
        `Unhandled Exception: ${exception.name} - ${exception.message}`,
        exception.stack,
        'AllExceptionsFilter',
      );

      if (exception.name === 'TypeError') {
        error = 'Type Error';
        if (!isDevelopment) {
          message =
            'A data type error occurred. Please check your input and try again.';
        }
      } else if (exception.name === 'ReferenceError') {
        error = 'Reference Error';
        if (!isDevelopment) {
          message =
            'A reference error occurred. Please try again or contact support if the problem persists.';
        }
      } else if (exception.name === 'SyntaxError') {
        error = 'Syntax Error';
        if (!isDevelopment) {
          message =
            'A syntax error occurred. Please check your request format and try again.';
        }
      }
    } else if (typeof exception === 'string') {
      message = exception;
    } else if (typeof exception === 'object' && exception !== null) {
      const errorObj = exception as { message?: string; error?: string };
      message = errorObj.message || message;
      error = errorObj.error || error;
    }

    const errorResponse = new ErrorResponseDto(
      statusCode,
      message,
      request.url,
      request.method,
      error,
    );

    response.status(statusCode).json(errorResponse);
  }
}
