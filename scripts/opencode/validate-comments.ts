/**
 * Moves the review comments that don't point at a line of the diff to the body.
 *
 * GitHub rejects the whole review when one inline comment points at a line
 * that isn't in the diff. Reads the review payload (JSON) from stdin and the
 * full PR diff as the first argument, and writes the payload to stdout with
 * those comments listed in `body` instead. A comment is valid when its path is
 * in the diff, its side is RIGHT and its line is an added or context line of
 * the new file.
 *
 * Usage: node scripts/opencode/validate-comments.ts <full.diff> < payload.json > payload.json
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ReviewComment {
  path?: string | null;
  line?: number | null;
  side?: string | null;
  body?: string | null;
}

export interface ReviewPayload {
  body: string;
  comments?: ReviewComment[];
  [key: string]: unknown;
}

const HUNK = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/**
 * Maps each path to the new-file lines the diff shows.
 *
 * Headers are told from content by the hunk's line counts, so a removed line
 * `-- x` or an added line `++ x` is never taken for a file header.
 */
export function diffLines(diff: string): Map<string, Set<number>> {
  const lines = new Map<string, Set<number>>();
  let path: string | undefined;
  let current = 0;
  let old = 0;
  let added = 0;
  for (const line of diff.split('\n')) {
    if (old > 0 || added > 0) {
      if (line.startsWith('\\')) continue;
      if (line.startsWith('-')) {
        old -= 1;
        continue;
      }
      if (line.startsWith('+')) {
        added -= 1;
      } else {
        old -= 1;
        added -= 1;
      }
      if (path) lines.get(path)?.add(current);
      current += 1;
    } else if (line.startsWith('diff --git ')) {
      path = undefined;
    } else if (line.startsWith('+++ ')) {
      const name = line.slice(4).split('\t')[0];
      path = name.startsWith('b/') ? name.slice(2) : undefined;
      if (path && !lines.has(path)) lines.set(path, new Set());
    } else {
      const match = HUNK.exec(line);
      if (!match) continue;
      // A missing count means 1; a count of 0 means no lines on that side.
      old = Number(match[1] ?? 1);
      current = Number(match[2]);
      added = Number(match[3] ?? 1);
    }
  }
  return lines;
}

/** How a missing value reads in the review body (as the Python version did). */
function show(value: unknown): string {
  return value === null || value === undefined ? 'None' : String(value);
}

/** Returns the payload with the comments outside the diff moved to its body. */
export function validateComments(
  payload: ReviewPayload,
  diff: string,
): ReviewPayload {
  const shown = diffLines(diff);
  const inline: ReviewComment[] = [];
  const outside: ReviewComment[] = [];
  for (const comment of payload.comments ?? []) {
    // A side set to null counts as not RIGHT, as before; only a missing one is.
    const side = 'side' in comment ? comment.side : 'RIGHT';
    const { line, path } = comment;
    const ok =
      side === 'RIGHT' &&
      Number.isInteger(line) &&
      typeof path === 'string' &&
      (shown.get(path)?.has(line as number) ?? false);
    (ok ? inline : outside).push(comment);
  }
  payload.comments = inline;
  if (outside.length) {
    const items = outside
      .map((c) => `- \`${show(c.path)}:${show(c.line)}\`: ${show(c.body)}`)
      .join('\n');
    payload.body +=
      `\n\n${outside.length} comment(s) point outside the diff, ` +
      `so they are listed here instead of inline:\n\n${items}`;
  }
  return payload;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [diffPath] = process.argv.slice(2);
  if (!diffPath)
    throw new Error('Usage: validate-comments.ts <full.diff> < payload.json');
  const payload = JSON.parse(readFileSync(0, 'utf8')) as ReviewPayload;
  const diff = readFileSync(diffPath, 'utf8');
  process.stdout.write(JSON.stringify(validateComments(payload, diff)));
}
