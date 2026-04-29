import { z } from 'zod';

export const checkPermissionsSchema = z.object({
  permissions: z.array(
    z.object({
      resource: z.string(),
      action: z.string(),
    }),
  ),
});

export const checkPermissionsResponseSchema = z.object({
  success: z.boolean(),
  data: z.record(
    z.string(),
    z.object({
      resource: z.string(),
      action: z.string(),
      allowed: z.boolean(),
    }),
  ),
});

export type CheckPermissionsDto = z.infer<typeof checkPermissionsSchema>;
export type CheckPermissionsResponse = z.infer<
  typeof checkPermissionsResponseSchema
>;
