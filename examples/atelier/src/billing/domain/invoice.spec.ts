import { describe, expect, it } from 'vitest';
import { Invoice } from './invoice';

describe('Invoice', () => {
  it('rejects a negative total', () => {
    expect(() =>
      Invoice.issue({
        id: 'inv',
        organizationId: 'org',
        customerName: 'Northwind',
        totalCents: -1,
      }),
    ).toThrow(/negative/);
  });
});
