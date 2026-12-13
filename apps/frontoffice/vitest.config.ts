import { defineConfig, mergeConfig } from 'vitest/config';
import rootConfig from '../../vitest.config';

export default mergeConfig(
  rootConfig,
  defineConfig({
    test: {
      exclude: ['**/e2e/**', '**/node_modules/**'],
      // Coverage floors (GT-13), a little under the 2026-12-13 measurement; raise them as tests grow.
      coverage: { thresholds: { lines: 24, statements: 23, functions: 13, branches: 17 } },
    },
  }),
);
