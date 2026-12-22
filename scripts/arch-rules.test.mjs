import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const config = createRequire(import.meta.url)('../.dependency-cruiser.cjs');
const excluded = new RegExp(config.options.exclude.path);

test('imports of packages that ship their code in dist/ are still checked', () => {
  assert.equal(excluded.test('node_modules/.pnpm/sharp@1/node_modules/sharp/dist/index.js'), false);
  assert.equal(excluded.test('node_modules/better-auth/dist/index.mjs'), false);
});

test('our own build output is left out', () => {
  assert.equal(excluded.test('apps/api/dist/main.js'), true);
  assert.equal(excluded.test('apps/app/.expo/types/router.d.ts'), true);
});
