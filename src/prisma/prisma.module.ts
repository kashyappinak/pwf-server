import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { SeedService } from './super-admin.seed';

@Module({
  providers: [PrismaService, SeedService],
  exports: [PrismaService],
})
export class PrismaModule {}
