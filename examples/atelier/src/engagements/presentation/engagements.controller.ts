import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import type { Actor } from '../../shared/actor';
import { CurrentActor } from '../../shared/current-actor.decorator';
import { TenantGuard } from '../../shared/tenant.guard';
import { OpenEngagementDto } from '../application/dto/open-engagement.dto';
import { OpenEngagementService } from '../application/open-engagement.service';

@Controller('engagements')
@UseGuards(TenantGuard)
export class EngagementsController {
  constructor(private readonly engagements: OpenEngagementService) {}

  @Post()
  open(@CurrentActor() actor: Actor, @Body() dto: OpenEngagementDto) {
    return this.engagements.open(actor, dto);
  }

  @Get()
  list(@CurrentActor() actor: Actor) {
    return this.engagements.list(actor);
  }
}
