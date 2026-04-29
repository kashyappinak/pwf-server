/* eslint-disable @typescript-eslint/no-unsafe-enum-comparison */
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorResponseDto } from '../dto/error-response.dto';

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  private getDefaultMessage(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'Your request is invalid. Please check your input and try again.';
      case HttpStatus.UNAUTHORIZED:
        return 'You are not authorized to access this resource. Please log in or check your credentials.';
      case HttpStatus.FORBIDDEN:
        return 'You do not have permission to perform this action.';
      case HttpStatus.NOT_FOUND:
        return 'The requested resource was not found. Please check the URL and try again.';
      case HttpStatus.METHOD_NOT_ALLOWED:
        return 'This HTTP method is not allowed for this endpoint.';
      case HttpStatus.CONFLICT:
        return 'A conflict occurred. The resource may already exist or be in use.';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'The request is well-formed but contains semantic errors. Please review your input.';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too many requests. Please wait a moment and try again.';
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return 'An internal server error occurred. Please try again later or contact support if the problem persists.';
      case HttpStatus.BAD_GATEWAY:
        return 'The server received an invalid response. Please try again later.';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'The service is temporarily unavailable. Please try again later.';
      case HttpStatus.GATEWAY_TIMEOUT:
        return 'The request timed out. Please try again later.';
      default:
        return 'An error occurred while processing your request.';
    }
  }

  private getDefaultErrorType(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'Bad Request';
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized';
      case HttpStatus.FORBIDDEN:
        return 'Forbidden';
      case HttpStatus.NOT_FOUND:
        return 'Not Found';
      case HttpStatus.METHOD_NOT_ALLOWED:
        return 'Method Not Allowed';
      case HttpStatus.CONFLICT:
        return 'Conflict';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'Unprocessable Entity';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too Many Requests';
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return 'Internal Server Error';
      case HttpStatus.BAD_GATEWAY:
        return 'Bad Gateway';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Service Unavailable';
      case HttpStatus.GATEWAY_TIMEOUT:
        return 'Gateway Timeout';
      default:
        return HttpStatus[status] || 'Http Exception';
    }
  }

  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message: string;
    let error: string | undefined;
    let errors: Array<{ field: string; message: string }> | undefined;

    // Handle different response types
    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null
    ) {
      const responseObj = exceptionResponse as {
        message?: string | string[];
        error?: string;
        errors?: Array<{ field: string; message: string }>;
      };

      if (Array.isArray(responseObj.message)) {
        if (responseObj.message.length === 1) {
          message = responseObj.message[0];
        } else {
          message = `Multiple issues found: ${responseObj.message.join(', ')}`;
        }
        errors = responseObj.message.map((msg) => ({
          field: 'general',
          message: msg,
        }));
      } else {
        message =
          responseObj.message ||
          exception.message ||
          this.getDefaultMessage(status);
      }

      error = responseObj.error;
      errors = responseObj.errors || errors;
    } else {
      message = exception.message || this.getDefaultMessage(status);
    }

    // Set default error if not provided
    if (!error) {
      error = this.getDefaultErrorType(status);
    }

    const errorResponse = new ErrorResponseDto(
      status,
      message,
      request.url,
      request.method,
      error,
      errors,
    );

    if (status >= 500) {
      this.logger.error(`HTTP Error [${status}]: ${message}`, exception.stack);
    } else if (status >= 400) {
      this.logger.warn(`HTTP Error [${status}]: ${message}`);
    }

    response.status(status).json(errorResponse);
  }
}
