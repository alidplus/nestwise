import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Actor, SessionView } from '../../shared/actor';
import { SessionTokenService } from '../../shared/session-token.service';
import { MembershipService } from './membership.service';

@Injectable()
export class ActivateFirmService {
  constructor(
    private readonly memberships: MembershipService,
    private readonly sessions: SessionTokenService,
  ) {}

  async activate(actor: Actor, organizationId: string): Promise<SessionView> {
    const role = await this.memberships.findRole(organizationId, actor.userId);
    if (!role) throw new ForbiddenException('Not a member of this firm');
    return {
      token: this.sessions.issue({ userId: actor.userId, tenantId: organizationId, role }),
    };
  }
}
