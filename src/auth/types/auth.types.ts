import type { User, UserRole, Tenant } from '@prisma/client';

export type UserWithRelations = User & {
  userRoles: (UserRole & { role: { name: string } })[];
  tenant: Tenant;
};
