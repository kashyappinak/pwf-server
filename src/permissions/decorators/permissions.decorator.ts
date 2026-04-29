import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

export interface PermissionRequirement {
  resource: string;
  action: string;
}

/**
 * Decorator to require specific permissions for an endpoint
 * @param permissions Array of permission requirements (resource, action)
 * @example @Permissions({ resource: 'leave', action: 'create' })
 * @example @Permissions({ resource: 'user', action: 'read' }, { resource: 'user', action: 'update' })
 */
export const Permissions = (...permissions: PermissionRequirement[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
