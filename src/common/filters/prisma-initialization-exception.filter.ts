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

@Catch(Prisma.PrismaClientInitializationError)
export class PrismaInitializationExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(
    PrismaInitializationExceptionFilter.name,
  );

  catch(
    exception: Prisma.PrismaClientInitializationError,
    host: ArgumentsHost,
  ) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode = HttpStatus.SERVICE_UNAVAILABLE;
    let message =
      'Unable to connect to the database. Please try again later or contact support if the problem persists.';
    const error = 'Database Connection Error';

    if (exception.errorCode) {
      switch (exception.errorCode) {
        case 'P1001':
          message =
            'Cannot reach the database server. The server may be down or unreachable. Please try again later.';
          break;
        case 'P1002':
          message =
            'Database connection timed out. The server is taking too long to respond. Please try again in a moment.';
          break;
        case 'P1003':
          message =
            'The specified database does not exist. Please verify the database name and try again.';
          break;
        case 'P1008':
          message =
            'Database operation timed out. The request took too long to complete. Please try again.';
          break;
        case 'P1009':
          message =
            'The database already exists. This is usually not an error, but if you need help, please contact support.';
          break;
        case 'P1010':
          message =
            'Database access was denied. Please check your credentials and permissions, then try again.';
          break;
        case 'P1011':
          message =
            'TLS/SSL connection error. There may be a security configuration issue. Please contact support.';
          break;
        case 'P1012':
          message =
            'Database schema validation failed. The database structure may be incompatible. Please contact support.';
          break;
        case 'P1013':
          message =
            'Invalid database connection string. Please verify your database configuration.';
          break;
        case 'P1014':
          message =
            'The database model does not exist. This may indicate a configuration issue. Please contact support.';
          break;
        case 'P1015':
          message =
            'Unsupported database version. Please upgrade your database or contact support for assistance.';
          break;
        case 'P1016':
          message =
            'Incorrect number of parameters in the database query. This is a system error. Please contact support.';
          break;
        case 'P1017':
          message =
            'Database server closed the connection unexpectedly. Please try again. If the problem persists, contact support.';
          break;
        default:
          message =
            'Database initialization failed. Please try again later or contact support if the problem continues.';
      }
    }

    const errorResponse = new ErrorResponseDto(
      statusCode,
      message,
      request.url,
      request.method,
      error,
    );

    this.logger.error(
      `Prisma Initialization Error [${exception.errorCode}]: ${message}`,
      exception.stack,
    );

    response.status(statusCode).json(errorResponse);
  }
}
