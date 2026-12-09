import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'invoices' })
export class InvoiceOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  organizationId!: string;

  @Column()
  customerName!: string;

  @Column('int')
  totalCents!: number;
}
