/**
 * Short pieces of penpotqa code to put in an AI prompt, so the model doesn't
 * have to open whole files: the test block of a failing test, the page object
 * methods it calls, and the lines around an error location.
 *
 * Files are read from the working tree, or from a commit with `ref` (git show),
 * to read the code a past run used.
 */

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as nodePath from 'node:path';

const cache = new Map<string, string[] | null>();

/** Lines of a repo file (path from the repo root), or null if it doesn't exist. */
export function readLines(path: string, ref = ''): string[] | null {
  const key = `${ref}:${path}`;
  if (!cache.has(key)) {
    let text: string | null = null;
    try {
      text = ref
        ? execFileSync('git', ['show', `${ref}:${path}`], {
            encoding: 'utf-8',
            stdio: ['ignore', 'pipe', 'ignore'],
          })
        : fs.readFileSync(path, 'utf-8');
    } catch {
      text = null;
    }
    cache.set(key, text === null ? null : text.split('\n'));
  }
  return cache.get(key) ?? null;
}

function numbered(lines: string[], from: number, mark?: number): string {
  const width = String(from + lines.length).length;
  return lines
    .map((line, i) => {
      const n = from + i;
      return `${n === mark ? '>' : ' '}${String(n).padStart(width)} | ${line}`;
    })
    .join('\n');
}

/** Lines around `line` (1-based), numbered, with `>` on that line. */
export function codeAround(
  path: string,
  line: number,
  { before = 3, after = 3, ref = '' } = {},
): string | undefined {
  const lines = readLines(path, ref);
  if (!lines || line < 1 || line > lines.length) return undefined;
  const from = Math.max(1, line - before);
  return numbered(lines.slice(from - 1, line + after), from, line);
}

/**
 * Lines from `start` (1-based) to the line that closes the block opened there,
 * found by indentation: the first later line with the same or less indentation
 * that starts with `}` or `)`. At most maxLines.
 */
function blockFrom(lines: string[], start: number, maxLines: number): string {
  const indent = lines[start - 1].search(/\S/);
  let end = Math.min(lines.length, start + maxLines - 1);
  for (let i = start; i < end; i++) {
    const text = lines[i];
    const own = text.search(/\S/);
    if (own !== -1 && own <= indent && /^[})]/.test(text.trim())) {
      end = i + 1;
      break;
    }
  }
  return numbered(lines.slice(start - 1, end), start);
}

/** The block that starts at `line` (1-based), numbered: a test from its spec line. */
export function blockAt(
  path: string,
  line: number,
  { maxLines = 30, ref = '' } = {},
): string | undefined {
  const lines = readLines(path, ref);
  if (!lines || line < 1 || line > lines.length) return undefined;
  return blockFrom(lines, line, maxLines);
}

export interface TestBlock {
  path: string;
  line: number;
  code: string;
}

/**
 * The block of a test in its spec, found by its title (without the
 * "(Qase ID: …)" suffix of the report).
 * @param specPath - Spec path from the repo root, e.g. tests/dashboard/x.spec.ts.
 */
export function testBlock(
  specPath: string,
  title: string,
  { maxLines = 30, ref = '' } = {},
): TestBlock | undefined {
  const lines = readLines(specPath, ref);
  if (!lines) return undefined;
  const bare = title.replace(/\s*\(Qase ID:[^)]*\)\s*$/i, '').trim();
  const titleLine = lines.findIndex(
    (line) =>
      line.includes(`'${bare}'`) ||
      line.includes(`"${bare}"`) ||
      line.includes(`\`${bare}\``),
  );
  if (titleLine === -1) return undefined;
  // The test call (test(, demoAccountApiFixture(, demoAccountFileTest.only(…)
  // can start a line or two above its title, with qase( on its own line.
  let start = titleLine;
  for (let i = titleLine; i >= Math.max(0, titleLine - 3); i--) {
    if (/\b\w*(?:test|Test|Fixture)(?:\.\w+)?\s*\(/.test(lines[i])) {
      start = i;
      break;
    }
  }
  return {
    path: specPath,
    line: start + 1,
    code: blockFrom(lines, start + 1, maxLines),
  };
}

function walkFiles(dir: string, out: string[]) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = nodePath.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(ts|js)$/.test(entry.name)) out.push(full);
  }
}

let pageFiles: string[] | undefined;

/**
 * The page object methods a piece of test code calls (`somePage.method(`),
 * found by their definition under pages/. Methods whose code matches
 * `prefer` (e.g. the matcher of the error) come first. At most maxMethods,
 * each cut at maxLines.
 */
export function calledMethods(
  code: string,
  {
    maxMethods = 3,
    maxLines = 25,
    ref = '',
    prefer,
  }: { maxMethods?: number; maxLines?: number; ref?: string; prefer?: RegExp } = {},
): TestBlock[] {
  if (!pageFiles) {
    pageFiles = [];
    if (fs.existsSync('pages')) walkFiles('pages', pageFiles);
  }
  const names = [
    ...new Set([...code.matchAll(/\b\w+\.(\w+)\(/g)].map((match) => match[1])),
  ].filter((name) => !/^(step|skip|slow|fixme|describe|beforeEach|use)$/.test(name));
  const found: TestBlock[] = [];
  for (const name of names) {
    const definition = new RegExp(`^\\s*(?:async\\s+)?${name}\\s*\\(`);
    for (const file of pageFiles) {
      const lines = readLines(file, ref);
      const index = lines?.findIndex((line) => definition.test(line)) ?? -1;
      if (lines && index !== -1) {
        found.push({
          path: file,
          line: index + 1,
          code: blockFrom(lines, index + 1, maxLines),
        });
        break;
      }
    }
  }
  const preferred = (block: TestBlock) => (prefer?.test(block.code) ? 0 : 1);
  return found
    .map((block, index) => ({ block, index }))
    .sort((a, b) => preferred(a.block) - preferred(b.block) || a.index - b.index)
    .slice(0, maxMethods)
    .map(({ block }) => block);
}
