import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenancyModule } from '../tenancy/tenancy.module';
import { IssueInvoiceService } from './application/issue-invoice.service';
import { InvoiceOrmEntity } from './infrastructure/invoice.orm-entity';
import { InvoiceRepository } from './infrastructure/invoice.repository';
import { BillingController } from './presentation/billing.controller';

@Module({
  imports: [TypeOrmModule.forFeature([InvoiceOrmEntity]), TenancyModule],
  controllers: [BillingController],
  providers: [InvoiceRepository, IssueInvoiceService],
})
export class BillingModule {}
