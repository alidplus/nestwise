import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoginService } from './application/login.service';
import { RegisterUserService } from './application/register-user.service';
import { UserOrmEntity } from './infrastructure/user.orm-entity';
import { UserRepository } from './infrastructure/user.repository';
import { IdentityController } from './presentation/identity.controller';

@Module({
  imports: [TypeOrmModule.forFeature([UserOrmEntity])],
  controllers: [IdentityController],
  providers: [UserRepository, RegisterUserService, LoginService],
})
export class IdentityModule {}
