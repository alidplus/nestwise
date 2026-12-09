import { describe, expect, it } from 'vitest';
import { User } from './user';

describe('User', () => {
  it('rejects an email without a domain', () => {
    expect(() => new User('id', 'not-an-email', 'hash')).toThrow(/invalid/i);
  });
});
