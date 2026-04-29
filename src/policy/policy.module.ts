import { Module } from '@nestjs/common';
import { PolicyController } from './policy.controller';
import { PolicyFileController } from './policy-file.controller';
import { PolicyService } from './policy.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PermissionsModule } from '../permissions/permissions.module';

@Module({
  imports: [PrismaModule, PermissionsModule],
  controllers: [PolicyController, PolicyFileController],
  providers: [PolicyService],
  exports: [PolicyService],
})
export class PolicyModule {}
