import { DomainError } from '../../shared/domain-error';

export class User {
  constructor(
    readonly id: string,
    readonly email: string,
    readonly passwordHash: string,
  ) {
    if (!email.includes('@')) {
      throw new DomainError('Email is invalid');
    }
  }
}
