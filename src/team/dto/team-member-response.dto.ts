import { z } from 'zod';
import { successResponseSchema } from '../../common/dto/success-response.dto';

export const teamMemberResponseDataSchema = z.object({
  id: z.string(),
  userId: z.string(),
  teamId: z.string(),
  teamLeaderId: z.string().nullable(),
  isLeader: z.boolean(),
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const teamMemberWithCanManageSchema =
  teamMemberResponseDataSchema.extend({
    canManage: z.boolean(),
  });

export const singleTeamMemberResponseSchema = successResponseSchema(
  teamMemberResponseDataSchema,
);

export const multipleTeamMembersResponseSchema = successResponseSchema(
  z.array(teamMemberWithCanManageSchema),
);

export type TeamMemberResponseData = z.infer<
  typeof teamMemberResponseDataSchema
>;
export type TeamMemberWithCanManage = z.infer<
  typeof teamMemberWithCanManageSchema
>;
export type SingleTeamMemberResponse = z.infer<
  typeof singleTeamMemberResponseSchema
>;
export type MultipleTeamMembersResponse = z.infer<
  typeof multipleTeamMembersResponseSchema
>;
