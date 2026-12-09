import { Body, Controller, Param, Post } from '@nestjs/common';
import type { Actor } from '../../shared/actor';
import { CurrentActor } from '../../shared/current-actor.decorator';
import { ActivateFirmService } from '../application/activate-firm.service';
import { OpenFirmDto } from '../application/dto/open-firm.dto';
import { OpenFirmService } from '../application/open-firm.service';

@Controller('organizations')
export class TenancyController {
  constructor(
    private readonly opening: OpenFirmService,
    private readonly activation: ActivateFirmService,
  ) {}

  @Post()
  open(@CurrentActor() actor: Actor, @Body() dto: OpenFirmDto) {
    return this.opening.open(actor, dto);
  }

  @Post(':organizationId/session')
  activate(
    @CurrentActor() actor: Actor,
    // Membership is checked before a tenant-scoped token is issued. See docs/decisions/0003-organization-session.md.
    // nestwise-disable-next-line client-tenant-id
    @Param('organizationId') organizationId: string,
  ) {
    return this.activation.activate(actor, organizationId);
  }
}
