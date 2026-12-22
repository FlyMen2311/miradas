import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const LEFTHOOK = join(root, 'node_modules/.bin/lefthook');
const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

// Inside a hook git and lefthook leave variables that point at this repository, or that skip jobs.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !/^(GIT_|LEFTHOOK)/.test(name)),
);

// A repository apart whose branch has nothing to push: there lefthook skips the jobs that look at files.
const temporary = mkdtempSync(join(tmpdir(), 'pre-push-'));
const repository = join(temporary, 'repository');
after(() => rmSync(temporary, { recursive: true, force: true }));
const git = (...args) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
    cwd: repository,
    env,
    stdio: 'pipe',
  });
execFileSync('git', ['init', '-q', '--bare', join(temporary, 'remote.git')], { env });
execFileSync('git', ['init', '-q', '-b', 'main', repository], { env });
for (const path of ['lefthook.yml', '.lefthook']) {
  cpSync(join(root, path), join(repository, path), { recursive: true });
}
git('add', '.');
git('-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'test');
git('remote', 'add', 'origin', join(temporary, 'remote.git'));
git('-c', 'core.hooksPath=/dev/null', 'push', '-q', '-u', 'origin', 'main');

/** Runs only that job of the hook, with the lines git would write on its stdin. Nothing is pushed. */
function push(...refs) {
  const input = refs.map(([local, remote]) => `${local} ${A} ${remote} ${B}\n`).join('');
  const args = ['run', 'pre-push', '--no-auto-install', '--job', 'not-main'];
  const { status, stdout, stderr } = spawnSync(LEFTHOOK, args, {
    cwd: repository,
    env,
    input,
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
}

test('nothing is pushed to main, whatever the branch it leaves from', () => {
  for (const local of ['HEAD', 'refs/heads/feat/x', 'refs/heads/main', '(delete)']) {
    const { status, output } = push([local, 'refs/heads/main']);
    assert.notEqual(status, 0, `${local}: ${output}`);
    assert.match(output, /Do not push to main/);
  }
});

test('main is found among several refs', () => {
  const branch = ['refs/heads/feat/x', 'refs/heads/feat/x'];
  assert.match(push(branch, ['refs/heads/main', 'refs/heads/main']).output, /Do not push to main/);
});

test('a branch can be pushed, also from main or with main in its name', () => {
  for (const remote of ['refs/heads/feat/x', 'refs/heads/fix/main', 'refs/heads/main-menu']) {
    const { status, output } = push(['refs/heads/main', remote]);
    assert.equal(status, 0, output);
    assert.match(output, /✓ not-main/);
  }
});
