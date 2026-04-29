import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UserPayload } from '../../interfaces';

export const GetUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): UserPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: UserPayload }>();
    return request.user;
  },
);
