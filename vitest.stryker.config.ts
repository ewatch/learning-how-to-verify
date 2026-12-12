import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config';

// Used only by StrykerJS. Its instrumentation (mutant switching + per-test coverage)
// makes loop-heavy engine tests such as the fuzzer run ~30x slower than normal,
// so the default 5 s limit fails the initial dry run. Normal `npm test` keeps 5 s.
// Stryker still applies its own per-mutant timeout (timeoutMS in stryker.config.json).
// Exclude site-content and visualization tests that never import src/sim/engine/.
export default mergeConfig(base, defineConfig({
  test: {
    testTimeout: 60_000,
    exclude: [
      'tests/unit/data.test.ts',
      'tests/unit/gloss.test.ts',
      'tests/unit/in-use.test.ts',
      'tests/unit/llms-index.test.ts',
      'tests/unit/markdown-twins.test.ts',
      'tests/unit/pages.test.ts',
      'tests/unit/petstore.test.ts',
      'tests/unit/references.test.ts',
      'tests/unit/search.test.ts',
      'tests/unit/start-progress.test.ts',
      'tests/unit/tour-bar-view.test.ts',
      'tests/unit/tour-state.test.ts',
      'tests/unit/viz-*.test.ts',
    ],
  },
}));
