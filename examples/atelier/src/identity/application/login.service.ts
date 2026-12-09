import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { SessionView } from '../../shared/actor';
import { SessionTokenService } from '../../shared/session-token.service';
import { verifyPassword } from '../infrastructure/password';
import { UserRepository } from '../infrastructure/user.repository';
import type { LoginDto } from './dto/login.dto';

@Injectable()
export class LoginService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionTokenService,
  ) {}

  async login(dto: LoginDto): Promise<SessionView> {
    const user = await this.users.findByEmail(dto.email.trim().toLowerCase());
    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Email or password is wrong');
    }
    return {
      token: this.sessions.issue({ userId: user.id, tenantId: null, role: null }),
    };
  }
}
