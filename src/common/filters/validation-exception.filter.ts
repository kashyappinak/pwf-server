import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorResponseDto } from '../dto/error-response.dto';

@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ValidationExceptionFilter.name);

  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const exceptionResponse = exception.getResponse();

    let message =
      'Your request contains invalid data. Please review the errors below and try again.';
    const errors: Array<{ field: string; message: string }> = [];

    if (
      typeof exceptionResponse === 'object' &&
      exceptionResponse !== null &&
      'message' in exceptionResponse
    ) {
      const responseObj = exceptionResponse as {
        message?: string | string[] | Array<{ field: string; message: string }>;
        errors?: Array<{ field: string; message: string }>;
      };

      if (responseObj.errors && Array.isArray(responseObj.errors)) {
        errors.push(...responseObj.errors);

        if (responseObj.message && typeof responseObj.message === 'string') {
          message = responseObj.message;
        } else if (errors.length === 1) {
          const error = errors[0];
          message =
            error.field === 'root'
              ? error.message
              : `${error.field}: ${error.message}`;
        } else {
          message = `Please fix ${errors.length} error${errors.length > 1 ? 's' : ''} in your input:`;
        }
      } else {
        const messages = responseObj.message;

        if (Array.isArray(messages)) {
          messages.forEach(
            (msg: string | { field: string; message: string }) => {
              if (typeof msg === 'string') {
                errors.push({ field: 'general', message: msg });
              } else if (
                typeof msg === 'object' &&
                'field' in msg &&
                'message' in msg
              ) {
                errors.push({ field: msg.field, message: msg.message });
              }
            },
          );

          if (errors.length > 0) {
            if (errors.length === 1) {
              const error = errors[0];
              message =
                error.field === 'general'
                  ? error.message
                  : `${error.field}: ${error.message}`;
            } else {
              message = `Please fix ${errors.length} error${errors.length > 1 ? 's' : ''} in your input:`;
            }
          }
        } else if (typeof messages === 'string') {
          message = messages;
          if (errors.length === 0) {
            errors.push({ field: 'general', message: messages });
          }
        }
      }
    }

    const errorResponse = new ErrorResponseDto(
      400,
      message,
      request.url,
      request.method,
      'Validation Error',
      errors.length > 0 ? errors : undefined,
    );

    this.logger.warn(
      `Validation Error on ${request.method} ${request.url}: ${message}`,
      JSON.stringify(errors),
    );

    response.status(400).json(errorResponse);
  }
}
