import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { HttpRequest } from './actor';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HttpRequest>();
    if (!request.actor?.tenantId) {
      throw new ForbiddenException('Choose a firm before using this route');
    }
    return true;
  }
}
