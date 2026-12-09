import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { Actor, SessionView } from '../../shared/actor';
import { SessionTokenService } from '../../shared/session-token.service';
import { MembershipOrmEntity } from '../infrastructure/membership.orm-entity';
import { OrganizationOrmEntity } from '../infrastructure/organization.orm-entity';
import type { OpenFirmDto } from './dto/open-firm.dto';

export interface FirmResponse extends SessionView {
  id: string;
  name: string;
}

@Injectable()
export class OpenFirmService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionTokenService,
  ) {}

  async open(actor: Actor, dto: OpenFirmDto): Promise<FirmResponse> {
    const opened = await this.dataSource.transaction(async (manager) => {
      const organization = manager.create(OrganizationOrmEntity, {
        id: randomUUID(),
        name: dto.name.trim(),
      });
      await manager.save(organization);
      const membership = manager.create(MembershipOrmEntity, {
        id: randomUUID(),
        organizationId: organization.id,
        userId: actor.userId,
        role: 'owner' as const,
      });
      await manager.save(membership);
      return organization;
    });
    return {
      id: opened.id,
      name: opened.name,
      token: this.sessions.issue({ userId: actor.userId, tenantId: opened.id, role: 'owner' }),
    };
  }
}
