import { z } from 'zod';

export const softDeleteTenantSchema = z
  .object({
    isDelete: z
      .boolean('isDelete must be true or false')
      .optional()
      .default(true),
    deletedAt: z
      .string('deletedAt must be a valid date string')
      .datetime('deletedAt must be a valid ISO datetime string')
      .optional(),
    deletedBy: z
      .string('deletedBy must be a string')
      .uuid('deletedBy must be a valid UUID')
      .optional(),
  })
  .optional()
  .default({ isDelete: true });

export type SoftDeleteTenantDto = z.infer<typeof softDeleteTenantSchema>;
