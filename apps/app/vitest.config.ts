import { defineConfig } from 'vitest/config';

// Logic that runs without a screen: state machines and platform rules. Components are covered by Maestro.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
