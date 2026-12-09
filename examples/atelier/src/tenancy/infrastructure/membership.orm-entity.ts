import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'memberships' })
export class MembershipOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column()
  organizationId!: string;

  @Column()
  userId!: string;

  @Column()
  role!: 'owner' | 'member';
}
