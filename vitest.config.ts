import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['checker/**/*.test.ts', 'cli/**/*.test.ts', 'examples/**/*.spec.ts'],
  },
});
