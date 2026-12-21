/**
 * Builds the review prompt for one diff part: the fixed instructions, the PR
 * context (when PR_CONTEXT points to a file), the name and description of every
 * code skill (`metadata.scope: code` in its frontmatter), and the part's diff.
 * Skills without that field, or with `scope: workflow`, are not part of the
 * review.
 *
 * Usage: node scripts/opencode/build-prompt.ts <part>.diff > <part>.prompt
 * (run from the repo root).
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { skillDescription, skillScope } from '../skills/frontmatter.ts';

const SKILLS_DIR = '.claude/skills';

/** The `- path: description` line of every code skill, sorted by path. */
function codeSkills(): string[] {
  return readdirSync(SKILLS_DIR)
    .filter((name) => !name.startsWith('.'))
    .map((name) => `${SKILLS_DIR}/${name}/SKILL.md`)
    .filter((path) => existsSync(path))
    .sort()
    .flatMap((path) => {
      const text = readFileSync(path, 'utf8');
      if (skillScope(text) !== 'code') return [];
      return [`- \`${path}\`: ${skillDescription(text) ?? ''}`];
    });
}

/** Returns the prompt for the diff part at diffPath. */
export function buildPrompt(diffPath: string): string {
  const prContext = process.env.PR_CONTEXT;
  return [
    readFileSync('.github/opencode/review-prompt.md', 'utf8'),
    prContext && statSync(prContext, { throwIfNoEntry: false })?.isFile()
      ? `\n${readFileSync(prContext, 'utf8')}`
      : '',
    '\n## Team skills\n\n',
    codeSkills()
      .map((line) => `${line}\n`)
      .join(''),
    '\n## Diff\n\n',
    readFileSync(diffPath, 'utf8'),
  ].join('');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [diffPath] = process.argv.slice(2);
  if (!diffPath) throw new Error('Usage: build-prompt.ts <part>.diff');
  process.stdout.write(buildPrompt(diffPath));
}
