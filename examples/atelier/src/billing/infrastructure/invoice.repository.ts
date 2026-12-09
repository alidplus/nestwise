import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invoice } from '../domain/invoice';
import { InvoiceOrmEntity } from './invoice.orm-entity';

@Injectable()
export class InvoiceRepository {
  constructor(
    @InjectRepository(InvoiceOrmEntity)
    private readonly repo: Repository<InvoiceOrmEntity>,
  ) {}

  async save(invoice: Invoice): Promise<void> {
    await this.repo.save({
      id: invoice.id,
      organizationId: invoice.organizationId,
      customerName: invoice.customerName,
      totalCents: invoice.totalCents,
    });
  }
}
