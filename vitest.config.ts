import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': import.meta.dirname,
      'server-only': `${import.meta.dirname}/lib/test/server-only.ts`,
    },
  },
  test: { include: ['lib/**/*.test.ts'] },
});
