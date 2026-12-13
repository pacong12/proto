import { defineConfig, mergeConfig } from 'vitest/config';
import rootConfig from '../../vitest.config';

// Run this project's tests with the shared aliases from the root config.
export default mergeConfig(
  rootConfig,
  defineConfig({
    test: {
      // Coverage floors (GT-13), a little under the 2026-12-13 measurement; raise them as tests grow.
      coverage: { thresholds: { lines: 73, statements: 69, functions: 74, branches: 59 } },
    },
  }),
);
