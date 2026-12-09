import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Actor } from '../../shared/actor';
import { MembershipRepository } from '../infrastructure/membership.repository';

@Injectable()
export class MembershipService {
  constructor(private readonly memberships: MembershipRepository) {}

  async requireOrganization(actor: Actor): Promise<string> {
    if (!actor.tenantId) throw new ForbiddenException('Choose a firm first');
    const role = await this.memberships.findRole(actor.tenantId, actor.userId);
    if (!role) throw new ForbiddenException('Not a member of this firm');
    return actor.tenantId;
  }

  async findRole(organizationId: string, userId: string): Promise<'owner' | 'member' | null> {
    return this.memberships.findRole(organizationId, userId);
  }
}
