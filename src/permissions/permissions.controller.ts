import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ACTIONS, RESOURCES } from '../constants';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PermissionsGuard } from './guards/permissions.guard';
import { Permissions } from './decorators/permissions.decorator';
import {
  checkPermissionsSchema,
  type CheckPermissionsDto,
} from './dto/check-permissions.dto';

@Controller('permissions')
@UseGuards(JwtAuthGuard)
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  // Get all available permissions (super admin, tenant admin, and admin only)
  @Get('all')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async getAllPermissions(@GetUser() user: UserPayload) {
    const permissions = await this.permissionsService.getAllPermissions(user);
    return {
      success: true,
      data: permissions,
    };
  }

  // Get current user's permissions
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getMyPermissions(@GetUser() user: UserPayload) {
    const permissions = await this.permissionsService.getUserPermissions(user);
    return {
      success: true,
      data: permissions,
    };
  }

  // Get permissions for a specific user (super admin, tenant admin, and admin only)
  @Get('user/:userId')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async getUserPermissions(@Param('userId') userId: string) {
    const permissions =
      await this.permissionsService.getUserPermissionsById(userId);
    return {
      success: true,
      data: permissions,
    };
  }

  // Batch check multiple permissions (super admin, tenant admin, and admin only)
  @Post('check')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.ROLE, action: ACTIONS.READ })
  @HttpCode(HttpStatus.OK)
  async checkPermissions(
    @Body(new ZodValidationPipe(checkPermissionsSchema))
    data: CheckPermissionsDto,
    @GetUser() user: UserPayload,
  ) {
    const result = await this.permissionsService.checkPermissions(
      user,
      data.permissions,
    );
    return {
      success: true,
      data: result,
    };
  }
}
