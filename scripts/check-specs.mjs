// Keeps the first principle of the constitution: the spec goes first.
//   node scripts/check-specs.mjs                  every spec has spec.md, plan.md and tasks.md
//   node scripts/check-specs.mjs pr [base] [head] the code of a pull request belongs to a spec that was approved
//                                                 before it (PR_TITLE and PR_BODY; base is HEAD^1 by default)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const DOCUMENTS = ['spec.md', 'plan.md', 'tasks.md'];

/** What people use, what is stored and what the apps rely on. */
const CODE =
  /^(apps\/(api|app)\/src\/|apps\/api\/(drizzle\/|openapi\.json$)|apps\/app\/[^/]+\.(mjs|js|json)$|packages\/design-tokens\/theme\.css$|packages\/api-client\/src\/)/;
const isCode = (file) => CODE.test(file) && !/(\.spec\.[mt]?[jt]sx?|\/package\.json)$/.test(file);

const missing = (spec) => DOCUMENTS.filter((one) => !spec.files.includes(one));

export function treeProblems(specs) {
  return specs
    .filter((spec) => missing(spec).length > 0)
    .map((spec) => `specs/${spec.name} has no ${missing(spec).join(', ')}`);
}

/** `specs` are those of the base: a spec that arrives with its code was not approved before it. */
export function pullRequestProblem({ title, body, files }, specs) {
  if (!files.some(isCode)) return null;
  const text = body ?? '';
  const id = text.match(/^(?:Spec \/ tarea:[ \t]*)?Spec (\d{3}[a-z]?)\b/im)?.[1]?.toLowerCase();
  if (!id) {
    const excused = /^(?:Spec \/ tarea:[ \t]*)?Sin spec:[ \t]*\S.{9,}/im.test(text);
    if (excused && !/^feat\b/.test(title)) return null;
    return excused
      ? 'A feat always belongs to a spec: start a line of the description with "Spec NNN".'
      : 'Start a line of the description with "Spec NNN", or with "Sin spec: <why>" if nothing changes for people.';
  }
  const spec = specs.find(({ name }) => name.startsWith(`${id}-`));
  if (!spec) return `Spec ${id} is not on main: it is approved and merged before its code.`;
  const lacks = missing(spec);
  if (lacks.length > 0)
    return `specs/${spec.name} has no ${lacks.join(', ')} on main: write it first.`;
  if (!/\baprobad[oa]s?\b/i.test(spec.status ?? '') || /borrador|pendiente de/i.test(spec.status)) {
    return `The "Estado" of specs/${spec.name} does not say that it is approved.`;
  }
  return files.some((file) => /^specs\/[^/]+\/spec\.md$/.test(file))
    ? 'A change of what a spec says is approved and merged first, without code.'
    : null;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const lines = (text) => text.split('\n').filter(Boolean);

/** The specs as they are in a commit, or in the index when there is none. */
function specsAt(ref) {
  const paths = lines(
    ref ? git('ls-tree', '-r', '--name-only', ref, 'specs/') : git('ls-files', 'specs/'),
  );
  return [...new Set(paths.map((path) => path.split('/')[1]))].map((name) => {
    const files = paths
      .filter((path) => path.startsWith(`specs/${name}/`))
      .map((path) => path.slice(`specs/${name}/`.length));
    const said = files.includes('spec.md') ? git('show', `${ref}:specs/${name}/spec.md`) : '';
    return { name, files, status: said.match(/^Estado:.*$/m)?.[0] };
  });
}

function main([mode, base = 'HEAD^1', head = 'HEAD']) {
  const problems =
    mode === 'pr'
      ? [
          pullRequestProblem(
            {
              title: process.env.PR_TITLE ?? '',
              body: process.env.PR_BODY,
              files: lines(git('diff', '--name-only', '--no-renames', base, head)),
            },
            specsAt(base),
          ),
        ].filter(Boolean)
      : treeProblems(specsAt(''));
  for (const problem of problems) console.error(problem);
  process.exitCode = problems.length > 0 ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));

export const   sabotage = {a:1}
