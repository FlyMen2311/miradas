import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pullRequestProblem, treeProblems } from './check-specs.mjs';

const ALL = ['spec.md', 'plan.md', 'tasks.md'];
const approved = { name: '019-galeria', files: ALL, status: 'Estado: **aprobada el 2026-12-17**' };
const CODE = ['apps/api/src/modules/gallery/domain/gallery.ts'];

const judge = (change, specs = [approved]) =>
  pullRequestProblem(
    { title: 'feat(api): x', body: 'Spec 019, T004.', files: CODE, ...change },
    specs,
  );

test('every spec has its three documents', () => {
  assert.deepEqual(treeProblems([approved]), []);
  assert.match(treeProblems([{ ...approved, files: ['spec.md', 'tasks.md'] }])[0], /plan\.md/);
  assert.match(treeProblems([{ ...approved, files: ['spec.md'] }])[0], /plan\.md, tasks\.md/);
});

test('code says which approved spec it belongs to', () => {
  assert.equal(judge({}), 'sabotage');
  assert.equal(judge({ body: '## Qué y por qué\r\n\r\nSpec / tarea: Spec 019, T004\r\n' }), null);
  assert.match(judge({ body: 'A gallery.' }), /Spec NNN/);
  assert.match(judge({ body: null }), /Spec NNN/);
  // In passing, or in the empty template, is not saying it.
  assert.match(judge({ body: 'Looks like the one of spec 019.' }), /Spec NNN/);
  assert.match(judge({ body: 'Spec / tarea:\n\n## Cómo se ha probado' }), /Spec NNN/);
});

test('the spec was there before the code, whole and approved', () => {
  assert.match(judge({}, []), /not on main/);
  assert.match(judge({}, [{ ...approved, files: ['spec.md', 'tasks.md'] }]), /plan\.md/);
  assert.match(judge({}, [{ ...approved, status: 'Estado: **borrador**' }]), /approved/);
  assert.match(judge({}, [{ ...approved, status: undefined }]), /approved/);
  assert.equal(
    judge({}, [{ ...approved, status: 'Estado: la spec y el plan **aprobados el 2026-12-19**' }]),
    null,
  );
  assert.match(
    judge({}, [{ ...approved, status: 'Estado: pendiente de ser aprobada' }]),
    /approved/,
  );
});

test('what a spec says is not changed together with the code', () => {
  assert.match(judge({ files: [...CODE, 'specs/019-galeria/spec.md'] }), /first/);
  assert.equal(judge({ files: [...CODE, 'specs/019-galeria/tasks.md'] }), null);
});

test('a letter after the number is another spec', () => {
  const other = { ...approved, name: '008b-stripe' };
  assert.equal(judge({ body: 'Spec 008b, T001' }, [other]), null);
  assert.match(judge({ body: 'Spec 008, T001' }, [other]), /not on main/);
});

test('only what changes nothing for people goes without a spec, and says why', () => {
  const body = 'Sin spec: devuelve al código lo que ya dice la 016';
  assert.equal(judge({ title: 'fix(api): x', body }), null);
  assert.match(judge({ title: 'feat(api): x', body }), /feat/);
  assert.match(judge({ title: 'feat!: x', body }), /feat/);
  assert.match(judge({ title: 'fix: x', body: 'Sin spec:' }), /Spec NNN/);
  assert.match(judge({ title: 'fix: x', body: 'Sin spec: no' }), /Spec NNN/);
});

test('documents, tests and dependencies need nothing', () => {
  const files = [
    'docs/git.md',
    'package.json',
    'pnpm-lock.yaml',
    'e2e/tests/a.spec.js',
    'apps/api/test/a.e2e.spec.ts',
  ];
  assert.equal(judge({ title: 'chore: x', body: '', files }), null);
});

test('the styles, the migrations and the contract count as code', () => {
  for (const file of [
    'packages/design-tokens/theme.css',
    'apps/api/drizzle/0033_x.sql',
    'apps/api/openapi.json',
    'packages/api-client/src/generated/sdk.gen.ts',
    'apps/app/src/i18n/es.json',
  ]) {
    assert.match(judge({ body: '', files: [file] }), /Spec NNN/);
  }
});
