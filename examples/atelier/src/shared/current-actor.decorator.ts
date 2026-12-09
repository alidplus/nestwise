import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Actor, HttpRequest } from './actor';

export const CurrentActor = createParamDecorator((_data: unknown, ctx: ExecutionContext): Actor => {
  const request = ctx.switchToHttp().getRequest<HttpRequest>();
  if (!request.actor) {
    throw new UnauthorizedException();
  }
  return request.actor;
});
