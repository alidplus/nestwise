import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'engagements' })
export class EngagementOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  organizationId!: string;

  @Column()
  name!: string;
}
