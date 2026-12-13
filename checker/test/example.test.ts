import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { check } from '../src/index.js';

describe('Atelier example', () => {
  it('passes nestwise check', async () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../examples/atelier');
    const result = await check({ root, quiet: true });
    expect(result.findings).toEqual([]);
    expect(result.notes.some((note) => note.includes('Layout rules skipped'))).toBe(true);
  });
});
