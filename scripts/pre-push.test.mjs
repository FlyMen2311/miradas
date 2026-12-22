import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const LEFTHOOK = new URL('../node_modules/.bin/lefthook', import.meta.url).pathname;
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

/** Runs only that job of the hook, with the lines git would write on its stdin. Nothing is pushed. */
function push(...refs) {
  const input = refs.map(([local, remote]) => `${local} ${A} ${remote} ${B}\n`).join('');
  const args = ['run', 'pre-push', '--job', 'not-main'];
  // LEFTHOOK=0 in someone's shell would skip the job and pass for good.
  const env = { ...process.env, LEFTHOOK: '1' };
  const { status, stdout, stderr } = spawnSync(LEFTHOOK, args, { input, encoding: 'utf8', env });
  return { status, output: stdout + stderr };
}

test('nothing is pushed to main, whatever the branch it leaves from', () => {
  for (const local of ['HEAD', 'refs/heads/feat/x', 'refs/heads/main', '(delete)']) {
    const { status, output } = push([local, 'refs/heads/main']);
    assert.notEqual(status, 0, local);
    assert.match(output, /Do not push to main/);
  }
});

test('main is found among several refs', () => {
  const branch = ['refs/heads/feat/x', 'refs/heads/feat/x'];
  assert.notEqual(push(branch, ['refs/heads/main', 'refs/heads/main']).status, 0);
});

test('a branch can be pushed, also from main or with main in its name', () => {
  for (const remote of ['refs/heads/feat/x', 'refs/heads/fix/main', 'refs/heads/main-menu']) {
    const { status, output } = push(['refs/heads/main', remote]);
    assert.equal(status, 0, output);
    assert.match(output, /not-main/);
  }
});
