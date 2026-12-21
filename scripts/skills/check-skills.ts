/**
 * Every skill in .claude/skills needs `metadata.scope` (`code` or `workflow`)
 * in its frontmatter and a row with the same scope in .claude/skills/README.md:
 * the OpenCode review (scripts/opencode/build-prompt.ts) picks its skills by
 * scope. It also checks that the tests/ paths in
 * suggest-tests/references/area-map.md exist. Reads the staged copies (the git
 * index), so it checks what the commit will hold.
 *
 * Usage: node scripts/skills/check-skills.ts   (the pre-commit hook runs it)
 */

import { execFileSync } from 'node:child_process';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { skillScope } from './frontmatter.ts';

const README = '.claude/skills/README.md';
const AREA_MAP = '.claude/skills/suggest-tests/references/area-map.md';

function git(...args: string[]): string {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** The staged copy of a file. */
function staged(path: string): string {
  return git('show', `:${path}`);
}

function isStaged(path: string): boolean {
  try {
    execFileSync('git', ['cat-file', '-e', `:${path}`], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/** The Scope column (the last one) of a README table row, without spaces or backticks. */
function rowScope(row: string): string {
  const cells = row.split('|');
  const cell = cells.length > 1 ? cells[cells.length - 2] : row;
  return cell.replace(/[ `]/g, '');
}

/** Returns the problems with each skill's scope and README row. */
export function skillErrors(): string[] {
  const errors: string[] = [];
  const readme = staged(README).split('\n');
  const skills = git('ls-files', '.claude/skills/*/SKILL.md')
    .split('\n')
    .filter(Boolean);
  for (const skill of skills) {
    const name = basename(dirname(skill));
    const scope = skillScope(staged(skill));
    if (scope !== 'code' && scope !== 'workflow') {
      errors.push(
        `✗ ${name}: add 'scope: code' or 'scope: workflow' under 'metadata:' in the frontmatter of SKILL.md`,
      );
      continue;
    }
    const rows = readme.filter((line) =>
      line.includes(`[\`${name}\`](${name}/SKILL.md)`),
    );
    if (!rows.length) {
      errors.push(`✗ ${name}: add its row to the table in .claude/skills/README.md`);
    } else if (rows.map(rowScope).join('\n') !== scope) {
      errors.push(
        `✗ ${name}: its README row must say \`${scope}\` in the Scope column`,
      );
    }
  }
  return errors;
}

/**
 * Every tests/ path in the suggest-tests area map must still exist (globs such
 * as composition-*.spec.ts must match something), so a moved or renamed folder
 * doesn't leave the map pointing nowhere. Checked against the index too.
 */
export function areaMapErrors(): string[] {
  if (!isStaged(AREA_MAP)) return [];
  const paths = [...staged(AREA_MAP).matchAll(/`(tests\/[^`]+)`/g)].map((m) => m[1]);
  return [...new Set(paths)]
    .sort()
    .filter((path) => !git('ls-files', '--', `:(glob)${path}`, `:(glob)${path}/**`))
    .map(
      (path) =>
        `✗ suggest-tests: ${path} in references/area-map.md no longer exists; update the map`,
    );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.chdir(git('rev-parse', '--show-toplevel').trim());
  const errors = [...skillErrors(), ...areaMapErrors()];
  for (const error of errors) console.log(error);
  if (errors.length) {
    console.log(
      "Stage the fixes (git add) and commit again. See 'Adding a skill' in .claude/skills/README.md.",
    );
    process.exit(1);
  }
}
