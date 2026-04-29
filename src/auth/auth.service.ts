import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from '../interfaces';
import { UserWithRelations } from './types/auth.types';
import * as bcrypt from 'bcryptjs';
import type { User, UserRole } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { AUTH_MESSAGES } from '../constants';

// Authentication service responsible for user authentication and JWT token generation
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // Authenticate user and generate JWT token
  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const normalizedEmail = this.normalizeEmail(loginDto.email);
    const user = await this.findUserWithRelations(normalizedEmail);

    if (!user) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }

    this.validateUserStatus(user);
    await this.verifyPassword(loginDto.password, user.passwordHash);

    // Update last login timestamp (fire and forget for better performance)
    this.updateLastLogin(user.id).catch(() => {
      // Silently fail - last login update is not critical
    });

    const roles = this.extractRoleNames(user.userRoles);
    const payload = this.createJwtPayload(user, roles);
    const accessToken = this.jwtService.sign(payload);

    return {
      access_token: accessToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenantId: user.tenantId,
        roles,
      },
    };
  }

  // Normalize email address (lowercase and trim)
  private normalizeEmail(email: string): string {
    return email.toLowerCase().trim();
  }

  // Find user with roles and tenant relations
  private async findUserWithRelations(
    email: string,
  ): Promise<UserWithRelations | null> {
    return (await (this.prisma.user as Prisma.UserDelegate).findFirst({
      where: {
        email,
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
  }

  // Validate user and tenant active status
  private validateUserStatus(user: UserWithRelations): void {
    if (!user.isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.USER_INACTIVE);
    }

    if (!user.tenant.isActive) {
      throw new UnauthorizedException(AUTH_MESSAGES.TENANT_INACTIVE);
    }
  }

  // Verify password against stored hash
  private async verifyPassword(
    password: string,
    passwordHash: string,
  ): Promise<void> {
    const isPasswordValid = await bcrypt.compare(password, passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException(AUTH_MESSAGES.INVALID_CREDENTIALS);
    }
  }

  // Extract role names from user roles (only active, non-deleted roles)
  private extractRoleNames(
    userRoles: (UserRole & { role: { name: string } })[],
  ): string[] {
    // Filter out any soft-deleted roles (double-check, though query should already filter)
    return userRoles.filter((ur) => !ur.isDelete).map((ur) => ur.role.name);
  }

  // Create JWT payload from user data
  private createJwtPayload(user: User, roles: string[]): JwtPayload {
    return {
      sub: user.id,
      email: user.email,
      tenantId: user.tenantId,
      roles,
    };
  }

  // Update user's last login timestamp
  private async updateLastLogin(userId: string): Promise<void> {
    await (this.prisma.user as Prisma.UserDelegate).update({
      where: { id: userId },
      data: { lastLogin: new Date() },
    });
  }
}
