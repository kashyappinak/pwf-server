import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload, UserPayload } from '../../interfaces';
import { AUTH_MESSAGES } from '../../constants';
import { UserWithRelations } from '../types/auth.types';
import type { Prisma } from '@prisma/client';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secret = configService.get<string>('jwt.secret');
    if (!secret) {
      throw new Error('JWT_SECRET is not configured');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<UserPayload> {
    const user = (await (this.prisma.user as Prisma.UserDelegate).findFirst({
      where: {
        id: payload.sub,
        isDelete: false,
      },
      include: {
        userRoles: {
          where: { isDelete: false },
          include: { role: true },
        },
        tenant: true,
      },
    })) as UserWithRelations | null;

    if (!user || !user.isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.USER_NOT_FOUND_OR_INACTIVE);
    }

    if (!user.tenant.isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.TENANT_INACTIVE);
    }

    // Filter out any soft-deleted roles (double-check, though query should already filter)
    const activeRoles = user.userRoles.filter((user) => !user.isDelete);

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      tenantId: user.tenantId,
      roles: activeRoles.map((user) => user.role.name),
    };
  }
}
