import { Module } from '@nestjs/common';
import { TeamService } from './team.service';
import { TeamAuthorizationService } from './team-authorization.service';
import { TeamController } from './team.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { PermissionsModule } from '../permissions/permissions.module';

@Module({
  imports: [PrismaModule, PermissionsModule],
  controllers: [TeamController],
  providers: [TeamService, TeamAuthorizationService],
  exports: [TeamService, TeamAuthorizationService],
})
export class TeamModule {}
