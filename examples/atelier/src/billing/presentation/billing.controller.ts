import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import type { Actor } from '../../shared/actor';
import { CurrentActor } from '../../shared/current-actor.decorator';
import { TenantGuard } from '../../shared/tenant.guard';
import { IssueInvoiceDto } from '../application/dto/issue-invoice.dto';
import { IssueInvoiceService } from '../application/issue-invoice.service';

@Controller('invoices')
@UseGuards(TenantGuard)
export class BillingController {
  constructor(private readonly billing: IssueInvoiceService) {}

  @Post()
  issue(@CurrentActor() actor: Actor, @Body() dto: IssueInvoiceDto) {
    return this.billing.issue(actor, dto);
  }
}
