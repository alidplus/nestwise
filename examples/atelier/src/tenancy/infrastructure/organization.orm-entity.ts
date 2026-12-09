import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'organizations' })
export class OrganizationOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  name!: string;
}
