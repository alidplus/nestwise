import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { SessionGuard } from './session.guard';
import { SessionTokenService } from './session-token.service';
import { TenantGuard } from './tenant.guard';

@Module({
  controllers: [HealthController],
  providers: [SessionTokenService, SessionGuard, TenantGuard],
  exports: [SessionTokenService, SessionGuard, TenantGuard],
})
export class SharedModule {}
