import { z } from 'zod';

export const permissionSchema = z.object({
  id: z.string(),
  name: z.string(),
  resource: z.string(),
  action: z.string(),
  description: z.string().nullable().optional(),
});

export const getPermissionsResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    userId: z.string(),
    permissions: z.array(permissionSchema),
    resourcePermissions: z.record(z.string(), z.array(z.string())),
  }),
});

export type Permission = z.infer<typeof permissionSchema>;
export type GetPermissionsResponse = z.infer<
  typeof getPermissionsResponseSchema
>;
