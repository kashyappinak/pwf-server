import {
  Controller,
  Get,
  Param,
  UseGuards,
  ForbiddenException,
  NotFoundException,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs/promises';
import { PolicyService } from './policy.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { UserPayload } from '../interfaces';
import { PermissionsGuard } from '../permissions/guards/permissions.guard';
import { Permissions } from '../permissions/decorators/permissions.decorator';
import { ROLES, RESOURCES, ACTIONS } from '../constants';

@Controller('uploads/policies')
@UseGuards(JwtAuthGuard)
export class PolicyFileController {
  constructor(private readonly policyService: PolicyService) {}

  // Check if user has super admin role
  private isSuperAdmin(user: UserPayload): boolean {
    return user.roles.includes(ROLES.SUPER_ADMIN);
  }

  /**
   * View/Download policy file
   * Requires POLICY:READ permission
   * Super admin can view any policy file, others can only view their tenant's policy files
   * Route: /api/uploads/policies/:tenantId/:filename
   */
  @Get(':tenantId/:filename')
  @UseGuards(PermissionsGuard)
  @Permissions({ resource: RESOURCES.POLICY, action: ACTIONS.READ })
  async viewFile(
    @Param('tenantId') tenantId: string,
    @Param('filename') filename: string,
    @GetUser() user: UserPayload,
    @Res() res: Response,
  ): Promise<void> {
    // Validate parameters
    if (!filename || filename.trim() === '') {
      throw new NotFoundException('Filename is required');
    }

    if (!tenantId || tenantId.trim() === '') {
      throw new NotFoundException('Tenant ID is required');
    }

    // Decode URL-encoded filename
    let decodedFilename: string;
    try {
      decodedFilename = decodeURIComponent(filename);
    } catch {
      // If decoding fails, use original filename
      decodedFilename = filename;
    }

    // Super admin can view any tenant's files, others can only view their tenant's files
    if (!this.isSuperAdmin(user) && user.tenantId !== tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only view files from your tenant.',
      );
    }

    // Try to find policy - handle both cases:
    // 1. Frontend passes original fileName (e.g., "graph TD.txt")
    // 2. Frontend passes full filePath (e.g., "uploads\policies\...\1767598723513_graph_TD.txt")
    let policy = await this.policyService.findPolicyByFileName(
      decodedFilename,
      tenantId,
    );

    // If not found by fileName, try finding by filePath (in case frontend passed the full path)
    // This handles cases where frontend sends the full filePath instead of just fileName
    if (!policy) {
      policy = await this.policyService.findPolicyByFilePathWithTenant(
        decodedFilename,
        tenantId,
      );
    }

    if (!policy) {
      throw new NotFoundException(
        `Policy file not found: ${decodedFilename} for tenant ${tenantId}`,
      );
    }

    // Ensure tenant access for non-superadmin users
    if (!this.isSuperAdmin(user) && policy.tenantId !== user.tenantId) {
      throw new ForbiddenException(
        'Access denied. You can only view files from your tenant.',
      );
    }

    // Use the filePath from the policy (which includes the timestamp prefix)
    // Verify the file exists on disk
    const fullPath = path.join(process.cwd(), policy.filePath);
    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException(
        `File not found on disk: ${policy.filePath}. Original filename: ${decodedFilename}`,
      );
    }

    // Serve the file
    await this.policyService.serveFile(policy.filePath, policy.mimeType, res);
  }
}
