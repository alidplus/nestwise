import { ConflictException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { SessionView } from '../../shared/actor';
import { SessionTokenService } from '../../shared/session-token.service';
import { User } from '../domain/user';
import { hashPassword } from '../infrastructure/password';
import { UserRepository } from '../infrastructure/user.repository';
import type { RegisterUserDto } from './dto/register-user.dto';
import type { UserResponse } from './dto/user.response.dto';

@Injectable()
export class RegisterUserService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionTokenService,
  ) {}

  async register(dto: RegisterUserDto): Promise<UserResponse & SessionView> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);
    if (existing) throw new ConflictException('Email is already registered');
    const user = new User(randomUUID(), email, hashPassword(dto.password));
    await this.users.save(user);
    const token = this.sessions.issue({ userId: user.id, tenantId: null, role: null });
    return { id: user.id, email: user.email, token };
  }
}
