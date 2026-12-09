import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MembershipOrmEntity } from './membership.orm-entity';

@Injectable()
export class MembershipRepository {
  constructor(
    @InjectRepository(MembershipOrmEntity)
    private readonly repo: Repository<MembershipOrmEntity>,
  ) {}

  async findRole(organizationId: string, userId: string): Promise<'owner' | 'member' | null> {
    const row = await this.repo.findOne({ where: { organizationId, userId } });
    return row?.role ?? null;
  }
}
