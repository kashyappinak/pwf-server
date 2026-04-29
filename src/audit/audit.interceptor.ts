import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { Request, Response } from 'express';
import { AuditLogService } from './audit-log.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    const method = request.method;
    const url = request.originalUrl ?? request.url;

    const action = this.mapAction(method);
    const entity = this.extractEntity(url);

    // Extract actor information from request
    const actorId =
      typeof request.user === 'object' &&
      request.user !== null &&
      'id' in request.user
        ? String((request.user as { id: string }).id)
        : 'system';

    const actorType = actorId === 'system' ? 'SYSTEM' : 'USER';

    // Extract tenantId from user if available
    const tenantId =
      typeof request.user === 'object' &&
      request.user !== null &&
      'tenantId' in request.user &&
      request.user.tenantId
        ? String((request.user as { tenantId: string }).tenantId)
        : null;

    // Extract entityId from params, ensuring it's a string or undefined
    const entityIdParam = request.params?.id;
    const entityId: string | undefined =
      entityIdParam === undefined
        ? undefined
        : Array.isArray(entityIdParam)
          ? String(entityIdParam[0])
          : String(entityIdParam);

    const baseLog = {
      tenantId,
      actorType,
      actorId,
      action,
      entity,
      entityId,
      metadata: {
        method,
        url,
        params: request.params,
        query: request.query,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      },
    };

    return next.handle().pipe(
      tap(() => {
        void this.auditService.log({
          ...baseLog,
          metadata: {
            ...baseLog.metadata,
            statusCode: response.statusCode,
            success: true,
          },
        });
      }),
      catchError((error: unknown) => {
        const statusCode =
          typeof error === 'object' && error !== null && 'status' in error
            ? Number((error as { status?: number }).status)
            : 500;

        void this.auditService.log({
          ...baseLog,
          metadata: {
            ...baseLog.metadata,
            statusCode,
            success: false,
            error:
              typeof error === 'object' && error !== null && 'message' in error
                ? String((error as { message?: string }).message)
                : 'Unknown error',
          },
        });

        return throwError(() => error);
      }),
    );
  }

  private mapAction(method: string): string {
    switch (method) {
      case 'POST':
        return 'CREATE';
      case 'PUT':
      case 'PATCH':
        return 'UPDATE';
      case 'DELETE':
        return 'DELETE';
      default:
        return 'READ';
    }
  }

  private extractEntity(url: string): string {
    return (
      url.split('?')[0].split('/').filter(Boolean)[0]?.toUpperCase() ??
      'UNKNOWN'
    );
  }
}
