import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingModule } from './billing/billing.module';
import { AppConfigModule } from './config/config.module';
import { EngagementsModule } from './engagements/engagements.module';
import { IdentityModule } from './identity/identity.module';
import { SessionGuard } from './shared/session.guard';
import { SharedModule } from './shared/shared.module';
import { TenancyModule } from './tenancy/tenancy.module';

@Module({
  imports: [
    AppConfigModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('databaseUrl'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    SharedModule,
    IdentityModule,
    TenancyModule,
    EngagementsModule,
    BillingModule,
  ],
  providers: [{ provide: APP_GUARD, useExisting: SessionGuard }],
})
export class AppModule {}
