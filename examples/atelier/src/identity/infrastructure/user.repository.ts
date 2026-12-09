import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../domain/user';
import { UserOrmEntity } from './user.orm-entity';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.repo.findOne({ where: { email } });
    if (!row) return null;
    return new User(row.id, row.email, row.passwordHash);
  }

  async save(user: User): Promise<void> {
    await this.repo.save({
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
    });
  }
}
