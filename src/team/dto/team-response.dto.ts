import { z } from 'zod';
import { successResponseSchema } from '../../common/dto/success-response.dto';

export const teamResponseDataSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  tenantId: z.string(),
  createdBy: z.string().nullable(),
  createdAt: z.string(),
  updatedBy: z.string().nullable(),
  updatedAt: z.string(),
  deletedBy: z.string().nullable(),
  deletedAt: z.string().nullable(),
  isDelete: z.boolean(),
  memberCount: z.number(),
  leader: z
    .object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
    })
    .optional(),
});

export const teamDetailResponseDataSchema = teamResponseDataSchema.extend({
  members: z.array(z.any()).optional(), // Will be properly typed in service
});

export const singleTeamResponseSchema = successResponseSchema(
  teamResponseDataSchema,
);

export const singleTeamDetailResponseSchema = successResponseSchema(
  teamDetailResponseDataSchema,
);

export const multipleTeamsResponseSchema = successResponseSchema(
  z.array(teamResponseDataSchema),
);

export type TeamResponseData = z.infer<typeof teamResponseDataSchema>;
export type TeamDetailResponseData = z.infer<typeof teamDetailResponseDataSchema>;
export type SingleTeamResponse = z.infer<typeof singleTeamResponseSchema>;
export type SingleTeamDetailResponse = z.infer<typeof singleTeamDetailResponseSchema>;
export type MultipleTeamsResponse = z.infer<typeof multipleTeamsResponseSchema>;

