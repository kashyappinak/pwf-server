import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { ErrorResponseDto } from '../dto/error-response.dto';

@Catch(Prisma.PrismaClientValidationError)
export class PrismaClientExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaClientExceptionFilter.name);

  catch(exception: Prisma.PrismaClientValidationError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode = HttpStatus.BAD_REQUEST;
    let message =
      'Invalid data provided to the database. Please check your input and try again.';
    const error = 'Data Validation Error';
    const errors: Array<{ field: string; message: string }> = [];
    const errorMessage = exception.message;

    const fieldMatch = errorMessage.match(/Unknown arg `(\w+)`/);
    if (fieldMatch) {
      const fieldName = fieldMatch[1];
      message = `Unknown field "${fieldName}" in your request. Please remove it or check the field name.`;
      errors.push({
        field: fieldName,
        message: `The field "${fieldName}" is not recognized. Please check the field name and try again.`,
      });
    } else {
      const invalidValueMatch = errorMessage.match(
        /Invalid value for argument `(\w+)`/,
      );
      if (invalidValueMatch) {
        const fieldName = invalidValueMatch[1];
        message = `Invalid value provided for "${fieldName}". Please check the data type and format.`;
        errors.push({
          field: fieldName,
          message: `The value for "${fieldName}" is invalid. Please verify the data type and format.`,
        });
      }
    }

    const errorResponse = new ErrorResponseDto(
      statusCode,
      message,
      request.url,
      request.method,
      error,
      errors.length > 0 ? errors : undefined,
    );

    this.logger.error(
      `Prisma Validation Error: ${errorMessage}`,
      exception.stack,
    );

    response.status(statusCode).json(errorResponse);
  }
}
