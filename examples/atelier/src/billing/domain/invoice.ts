import { DomainError } from '../../shared/domain-error';

export class Invoice {
  private constructor(
    readonly id: string,
    readonly organizationId: string,
    readonly customerName: string,
    readonly totalCents: number,
  ) {}

  static issue(input: {
    id: string;
    organizationId: string;
    customerName: string;
    totalCents: number;
  }): Invoice {
    if (input.totalCents < 0) throw new DomainError('Invoice total cannot be negative');
    if (input.customerName.trim().length === 0) throw new DomainError('Customer name is required');
    return new Invoice(input.id, input.organizationId, input.customerName.trim(), input.totalCents);
  }
}
