import { DomainError } from '../../shared/domain-error';

export class Engagement {
  constructor(
    readonly id: string,
    readonly organizationId: string,
    readonly name: string,
  ) {
    if (name.trim().length === 0) throw new DomainError('Engagement name is required');
  }
}
