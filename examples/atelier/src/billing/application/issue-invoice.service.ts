import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Actor } from '../../shared/actor';
import { MembershipService } from '../../tenancy/application/membership.service';
import { Invoice } from '../domain/invoice';
import { InvoiceRepository } from '../infrastructure/invoice.repository';
import type { IssueInvoiceDto } from './dto/issue-invoice.dto';

export interface InvoiceResponse {
  id: string;
  customerName: string;
  totalCents: number;
}

@Injectable()
export class IssueInvoiceService {
  constructor(
    private readonly memberships: MembershipService,
    private readonly invoices: InvoiceRepository,
  ) {}

  async issue(actor: Actor, dto: IssueInvoiceDto): Promise<InvoiceResponse> {
    const organizationId = await this.memberships.requireOrganization(actor);
    const invoice = Invoice.issue({
      id: randomUUID(),
      organizationId,
      customerName: dto.customerName,
      totalCents: dto.totalCents,
    });
    await this.invoices.save(invoice);
    return {
      id: invoice.id,
      customerName: invoice.customerName,
      totalCents: invoice.totalCents,
    };
  }
}
