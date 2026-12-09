import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Engagement } from '../domain/engagement';
import { EngagementOrmEntity } from './engagement.orm-entity';

@Injectable()
export class EngagementRepository {
  constructor(
    @InjectRepository(EngagementOrmEntity)
    private readonly repo: Repository<EngagementOrmEntity>,
  ) {}

  async save(engagement: Engagement): Promise<void> {
    await this.repo.save({
      id: engagement.id,
      organizationId: engagement.organizationId,
      name: engagement.name,
    });
  }

  async list(organizationId: string): Promise<Engagement[]> {
    const rows = await this.repo.find({ where: { organizationId } });
    return rows.map((row) => new Engagement(row.id, row.organizationId, row.name));
  }
}
