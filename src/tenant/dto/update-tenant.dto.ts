import { z } from 'zod';
import { createTenantSchema } from './create-tenant.dto';

export const updateTenantSchema = createTenantSchema.partial();

export type UpdateTenantDto = z.infer<typeof updateTenantSchema>;
