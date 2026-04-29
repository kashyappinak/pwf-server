import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import type { PermissionRequirement } from '../decorators/permissions.decorator';
import { PermissionsService } from '../permissions.service';
import type { UserPayload } from '../../interfaces';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionsService: PermissionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionRequirement[]
    >(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    // If no permissions required, allow access
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user: UserPayload }>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Iterate over all required permissions and check if user has each one,
    // either directly or via CRUD permissions fallback (if user has all CRUD permissions for the resource).
    for (const permission of requiredPermissions) {
      const hasActionPermission = await this.permissionsService.hasPermission(
        user,
        permission.resource,
        permission.action,
      );

      // If user lacks explicit action permission, check if they have all CRUD permissions for the resource.
      if (!hasActionPermission) {
        const hasCrudPermissions =
          await this.permissionsService.hasAllCrudPermissions(
            user,
            permission.resource,
          );

        // If neither permission is present, deny access.
        if (!hasCrudPermissions) {
          throw new ForbiddenException(
            `Access denied. Required permission: ${permission.resource}:${permission.action}`,
          );
        }
      }
    }
    return true;
  }
}
