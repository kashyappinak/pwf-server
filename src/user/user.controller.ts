/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserService } from './user.service';
import { createUserSchema } from './dto/create-user.dto';
import type { CreateUserDto } from './dto/create-user.dto';
import { updateUserSchema } from './dto/update-user.dto';
import type { UpdateUserDto } from './dto/update-user.dto';
import { softDeleteUserSchema } from './dto/soft-delete-user.dto';
import type { SoftDeleteUserDto } from './dto/soft-delete-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { ROLES, RESOURCES, ACTIONS } from '../constants';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import { prismaContextService } from '../prisma/prisma-context.service';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  // Check if user has super admin role
  private isSuperAdmin(user: UserPayload): boolean {
    return user.roles.includes(ROLES.SUPER_ADMIN);
  }

  // Ensure user can only access users from their tenant
  private async ensureTenantAccess(
    user: UserPayload,
    targetUserId: string,
  ): Promise<void> {
    // Super admin can access all users
    if (this.isSuperAdmin(user)) {
      return;
    }

    // Verify target user belongs to same tenant
    const targetUser = await this.userService.findOne(targetUserId);
    if (targetUser.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only access users from your tenant.',
      );
    }
  }

  // Get all users with tenant filtering
  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.USER, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async findAll(@GetUser() user: UserPayload) {
    // Super admin sees all users, others see only their tenant
    const tenantId = this.isSuperAdmin(user) ? undefined : user.tenantId;
    return await this.userService.findAll(tenantId);
  }

  // Get current user profile
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getProfile(@GetUser() user: UserPayload) {
    return this.userService.findOne(user.id);
  }

  // Get user by ID
  @Get(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.USER, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @GetUser() user: UserPayload,
  ) {
    await this.ensureTenantAccess(user, id);
    return this.userService.findOne(id);
  }

  // Create new user
  @Post()
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.USER, action: ACTIONS.CREATE })
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body(new ZodValidationPipe(createUserSchema)) data: CreateUserDto,
    @GetUser() user: UserPayload,
  ) {
    // Non-super admins can only create users in their tenant
    if (!this.isSuperAdmin(user) && data.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only create users in your tenant.',
      );
    }
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.userService.create(data);
    });
  }

  // Update user
  @Patch(':id')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.USER, action: ACTIONS.UPDATE })
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) data: UpdateUserDto,
    @GetUser() user: UserPayload,
  ) {
    await this.ensureTenantAccess(user, id);
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.userService.update(id, data);
    });
  }

  // Soft delete user (sets isDelete: true)
  @Patch(':id/delete')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.USER, action: ACTIONS.DELETE })
  @HttpCode(HttpStatus.OK)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(softDeleteUserSchema)) data: SoftDeleteUserDto,
    @GetUser() user: UserPayload,
  ) {
    await this.ensureTenantAccess(user, id);
    // Ensure user context is set for audit fields
    return await prismaContextService.runWithUser(user.id, async () => {
      return await this.userService.remove(id, data, user.id);
    });
  }
}
