import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Actor } from '../../shared/actor';
import { MembershipService } from '../../tenancy/application/membership.service';
import { Engagement } from '../domain/engagement';
import { EngagementRepository } from '../infrastructure/engagement.repository';
import type { OpenEngagementDto } from './dto/open-engagement.dto';

export interface EngagementResponse {
  id: string;
  name: string;
}

@Injectable()
export class OpenEngagementService {
  constructor(
    private readonly memberships: MembershipService,
    private readonly engagements: EngagementRepository,
  ) {}

  async open(actor: Actor, dto: OpenEngagementDto): Promise<EngagementResponse> {
    const organizationId = await this.memberships.requireOrganization(actor);
    const engagement = new Engagement(randomUUID(), organizationId, dto.name);
    await this.engagements.save(engagement);
    return { id: engagement.id, name: engagement.name };
  }

  async list(actor: Actor): Promise<EngagementResponse[]> {
    const organizationId = await this.memberships.requireOrganization(actor);
    const rows = await this.engagements.list(organizationId);
    return rows.map((row) => ({ id: row.id, name: row.name }));
  }
}
