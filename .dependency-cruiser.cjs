// Hexagonal rules of the constitution (principle IV), checked by `pnpm arch` and the CI.
const MODULES = '^apps/api/src/modules/';
const TESTS = '\\.test\\.ts$';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-imports-only-domain',
      comment: 'The domain holds the rules and depends on nothing but the domain.',
      severity: 'error',
      from: { path: `${MODULES}[^/]+/domain/`, pathNot: TESTS },
      to: { pathNot: `${MODULES}[^/]+/domain/` },
    },
    {
      name: 'application-imports-only-domain-and-application',
      comment:
        'Use cases and ports depend on the domain and on each other, never on adapters or libraries.',
      severity: 'error',
      from: { path: `${MODULES}[^/]+/application/`, pathNot: TESTS },
      to: { pathNot: `${MODULES}[^/]+/(domain|application)/` },
    },
    {
      name: 'adapters-stay-in-their-module',
      comment: 'Only a module wires its own adapters; other modules use its application layer.',
      severity: 'error',
      from: { path: `${MODULES}([^/]+)/` },
      to: { path: `${MODULES}[^/]+/adapters/`, pathNot: `${MODULES}$1/` },
    },
    {
      name: 'adapters-not-imported-from-outside-modules',
      comment: 'The app root imports a module, not its adapters.',
      severity: 'error',
      from: { path: '^apps/api/src/', pathNot: MODULES },
      to: { path: `${MODULES}[^/]+/adapters/` },
    },
    {
      name: 'no-circular',
      comment:
        'The generated API client has type-only cycles of its own; it is not edited by hand.',
      severity: 'error',
      from: { pathNot: '^packages/api-client/src/generated/' },
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Only our own build output: most packages live in their own dist/, and excluding it hid those imports.
    exclude: { path: '^(apps|packages)/[^/]+/(dist|\\.expo|android|ios)/' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'] },
  },
};
