import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Dry run for every test: no key is read and nothing is signed unless a test clears it on purpose (decision 0014).
    env: { SELARAS_KERING: '1' },
  },
});
