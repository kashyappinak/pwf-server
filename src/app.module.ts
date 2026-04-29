import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from '@nestjs/config';
import { TenantModule } from './tenant/tenant.module';
import { PrismaService } from './prisma/prisma.service';
import { UserModule } from './user/user.module';
import { AuditLogService } from './audit/audit-log.service';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditInterceptor } from './audit/audit.interceptor';
import { AuditModule } from './audit/audit.module';
import { PrismaContextInterceptor } from './prisma/prisma-context.interceptor';
import { AuthModule } from './auth/auth.module';
import { LeaveModule } from './leave/leave.module';
import { RolesModule } from './roles/roles.module';
import { HolidayModule } from './holiday/holiday.module';
import { PermissionsModule } from './permissions/permissions.module';
import { PolicyModule } from './policy/policy.module';
import { TeamModule } from './team/team.module';
import { appConfig, databaseConfig, jwtConfig } from './config';

@Module({
  imports: [
    // Global configuration module
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, jwtConfig],
      envFilePath: ['.env.local', '.env'],
    }),
    // Feature modules
    PrismaModule,
    TenantModule,
    UserModule,
    AuditModule,
    AuthModule,
    LeaveModule,
    RolesModule,
    HolidayModule,
    PermissionsModule,
    PolicyModule,
    TeamModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PrismaService,
    AuditLogService,
    // Global interceptors - order matters: PrismaContextInterceptor must run first
    {
      provide: APP_INTERCEPTOR,
      useClass: PrismaContextInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
export class AppModule {}
