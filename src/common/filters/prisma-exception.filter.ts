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

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Database operation failed';
    let error = 'Database Error';
    const errors: Array<{ field: string; message: string }> = [];

    switch (exception.code) {
      case 'P2002':
        // Unique constraint violation
        statusCode = HttpStatus.CONFLICT;
        // eslint-disable-next-line no-case-declarations
        const target = (exception.meta?.target as string[]) || [];
        if (target.length > 0) {
          const fieldNames = target.join(', ');
          message = `A record with this ${fieldNames} already exists. Please use a different value.`;
          error = 'Duplicate Entry';
          errors.push({
            field: fieldNames,
            message: `The ${fieldNames} you provided is already in use. Please choose a different value.`,
          });
        } else {
          message =
            'A record with this value already exists. Please use a different value.';
          error = 'Duplicate Entry';
        }
        break;

      case 'P2025':
        // Record not found
        statusCode = HttpStatus.NOT_FOUND;
        message =
          'The requested record was not found. It may have been deleted or does not exist.';
        error = 'Record Not Found';
        break;

      case 'P2003':
        // Foreign key constraint violation
        statusCode = HttpStatus.BAD_REQUEST;
        // eslint-disable-next-line no-case-declarations
        const fieldName = exception.meta?.field_name as string;
        if (fieldName) {
          message = `Invalid reference: The ${fieldName} you specified does not exist. Please check and try again.`;
          error = 'Invalid Reference';
          errors.push({
            field: fieldName,
            message: `The ${fieldName} you provided does not exist. Please verify the value and try again.`,
          });
        } else {
          message =
            'Invalid reference to a related record. Please check your input and try again.';
          error = 'Invalid Reference';
        }
        break;

      case 'P2014':
        // Required relation violation
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'A required relationship is missing. Please provide all required related records.';
        error = 'Missing Required Relation';
        break;

      case 'P2000':
        // Value too long
        statusCode = HttpStatus.BAD_REQUEST;
        // eslint-disable-next-line no-case-declarations
        const columnName = exception.meta?.column_name as string;
        message = columnName
          ? `The value for ${columnName} is too long. Please shorten it and try again.`
          : 'The provided value exceeds the maximum allowed length. Please shorten it and try again.';
        error = 'Value Too Long';
        break;

      case 'P2001':
        // Record does not exist
        statusCode = HttpStatus.NOT_FOUND;
        message = 'The requested record does not exist';
        error = 'Record Not Found';
        break;

      case 'P2011':
        // Null constraint violation
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'A required field cannot be empty. Please provide a value for all required fields.';
        error = 'Missing Required Field';
        break;

      case 'P2012':
        // Missing required value
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'A required value is missing. Please provide all required information and try again.';
        error = 'Missing Required Value';
        break;

      case 'P2013':
        // Missing required argument
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'A required argument is missing. Please check your request and include all required parameters.';
        error = 'Missing Required Argument';
        break;

      case 'P2015':
        // Record not found
        statusCode = HttpStatus.NOT_FOUND;
        message = 'The requested record was not found';
        error = 'Record Not Found';
        break;

      case 'P2016':
        // Query interpretation error
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'Invalid query parameters. Please check your filters and try again.';
        error = 'Invalid Query';
        break;

      case 'P2017':
        // Records for relation not connected
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'The records you are trying to connect are not properly related. Please verify the relationship and try again.';
        error = 'Invalid Relationship';
        break;

      case 'P2018':
        // Required connected records not found
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Required connected records were not found';
        error = 'Required Connected Records Not Found';
        break;

      case 'P2019':
        // Input error
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Invalid input data';
        error = 'Input Error';
        break;

      case 'P2020':
        // Value out of range
        statusCode = HttpStatus.BAD_REQUEST;
        message =
          'The provided value is outside the allowed range. Please check the constraints and try again.';
        error = 'Value Out of Range';
        break;

      case 'P2021':
        // Table does not exist
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Database table does not exist';
        error = 'Table Not Found';
        break;

      case 'P2022':
        // Column does not exist
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Database column does not exist';
        error = 'Column Not Found';
        break;

      case 'P2023':
        // Inconsistent column data
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Inconsistent column data';
        error = 'Inconsistent Column Data';
        break;

      case 'P2024':
        // Timed out fetching a new connection
        statusCode = HttpStatus.REQUEST_TIMEOUT;
        message =
          'The database connection timed out. Please try again in a moment.';
        error = 'Connection Timeout';
        break;

      case 'P2026':
        // Unsupported feature
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message = 'Unsupported database feature';
        error = 'Unsupported Feature';
        break;

      case 'P2027':
        // Multiple errors occurred
        statusCode = HttpStatus.BAD_REQUEST;
        message = 'Multiple errors occurred during the operation';
        error = 'Multiple Errors';
        break;

      default:
        statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        message =
          'An unexpected database error occurred. Please try again later or contact support if the problem persists.';
        error = 'Database Error';
        this.logger.error(
          `Unhandled Prisma error [${exception.code}]: ${exception.message}`,
          exception.stack,
        );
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
      `Prisma Error [${exception.code}]: ${message}`,
      exception.stack,
    );

    response.status(statusCode).json(errorResponse);
  }
}
