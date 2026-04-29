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

@Catch(Prisma.PrismaClientRustPanicError)
export class PrismaRustPanicExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaRustPanicExceptionFilter.name);

  catch(exception: Prisma.PrismaClientRustPanicError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    const message =
      'A critical database error occurred. This is a system issue that has been logged. Please try again later or contact support if the problem persists.';
    const error = 'Critical Database Error';

    const errorResponse = new ErrorResponseDto(
      statusCode,
      message,
      request.url,
      request.method,
      error,
    );

    this.logger.error(
      `Prisma Rust Panic Error: ${exception.message}`,
      exception.stack,
    );

    response.status(statusCode).json(errorResponse);
  }
}
