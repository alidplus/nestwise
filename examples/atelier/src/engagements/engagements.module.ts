import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenancyModule } from '../tenancy/tenancy.module';
import { OpenEngagementService } from './application/open-engagement.service';
import { EngagementOrmEntity } from './infrastructure/engagement.orm-entity';
import { EngagementRepository } from './infrastructure/engagement.repository';
import { EngagementsController } from './presentation/engagements.controller';

@Module({
  imports: [TypeOrmModule.forFeature([EngagementOrmEntity]), TenancyModule],
  controllers: [EngagementsController],
  providers: [EngagementRepository, OpenEngagementService],
})
export class EngagementsModule {}
