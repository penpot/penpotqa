/**
 * Splits a PR diff into parts of at most MAX_BYTES, for one review call each.
 *
 * Each part holds whole hunks. A file that doesn't fit in the current part goes
 * on in the next one, with its header (`diff --git`, `---`, `+++`) repeated so
 * the model knows the path and can count lines from the `@@` headers. A single
 * hunk bigger than MAX_BYTES gets a part of its own.
 *
 * Usage: node scripts/opencode/split-diff.ts <diff> <out dir> [max bytes].
 * Writes <out dir>/part-NNN.diff and prints the number of parts. review-part.ts
 * calls splitDiff() with a smaller max to split a part the model couldn't
 * answer in two.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAX_BYTES = 15_000;

/** Yields [file header, hunk] pairs, in order. */
function* units(diff: string): Generator<[string, string]> {
  let header: string[] = [];
  let hunk: string[] = [];
  for (const line of diff.split(/(?<=\n)/)) {
    if (line.startsWith('diff --git ')) {
      if (hunk.length) yield [header.join(''), hunk.join('')];
      header = [line];
      hunk = [];
    } else if (line.startsWith('@@')) {
      if (hunk.length) yield [header.join(''), hunk.join('')];
      hunk = [line];
    } else if (hunk.length) {
      hunk.push(line);
    } else {
      header.push(line);
    }
  }
  if (hunk.length) yield [header.join(''), hunk.join('')];
}

/** Returns the parts of the diff, none bigger than maxBytes but a lone hunk. */
export function splitDiff(diff: string, maxBytes = MAX_BYTES): string[] {
  const parts: string[] = [];
  let current = '';
  let currentHeader: string | undefined;
  for (const [header, hunk] of units(diff)) {
    let piece = header === currentHeader ? hunk : header + hunk;
    if (
      current &&
      Buffer.byteLength(current) + Buffer.byteLength(piece) > maxBytes
    ) {
      parts.push(current);
      current = '';
      piece = header + hunk;
    }
    current += piece;
    currentHeader = header;
  }
  if (current) parts.push(current);
  return parts;
}

function main(args: string[]): void {
  const [diffPath, outDir, max] = args;
  if (!diffPath || !outDir) {
    throw new Error('Usage: split-diff.ts <diff> <out dir> [max bytes]');
  }
  const maxBytes = max === undefined ? MAX_BYTES : Number.parseInt(max, 10);
  if (!Number.isInteger(maxBytes)) throw new Error(`Invalid max bytes: ${max}`);

  const parts = splitDiff(readFileSync(diffPath, 'utf8'), maxBytes);
  mkdirSync(outDir, { recursive: true });
  parts.forEach((part, index) => {
    const name = `part-${String(index + 1).padStart(3, '0')}.diff`;
    writeFileSync(join(outDir, name), part);
  });
  console.log(parts.length);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
