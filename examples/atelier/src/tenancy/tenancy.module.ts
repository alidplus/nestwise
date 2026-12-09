import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivateFirmService } from './application/activate-firm.service';
import { MembershipService } from './application/membership.service';
import { OpenFirmService } from './application/open-firm.service';
import { MembershipOrmEntity } from './infrastructure/membership.orm-entity';
import { MembershipRepository } from './infrastructure/membership.repository';
import { OrganizationOrmEntity } from './infrastructure/organization.orm-entity';
import { TenancyController } from './presentation/tenancy.controller';

@Module({
  imports: [TypeOrmModule.forFeature([OrganizationOrmEntity, MembershipOrmEntity])],
  controllers: [TenancyController],
  providers: [MembershipRepository, MembershipService, OpenFirmService, ActivateFirmService],
  exports: [MembershipService],
})
export class TenancyModule {}
