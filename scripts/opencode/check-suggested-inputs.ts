/**
 * Checks the workflow inputs that the suggest-tests model returns.
 *
 * Reads the model's answer (Markdown) from the first argument. Its last
 * ```json block holds the suggested inputs, {"tests": [...], "grep": "..."}.
 * Writes:
 *
 * - 2nd argument: the answer without that block;
 * - 3rd argument: the checked inputs as JSON, also used for the job outputs:
 *     {"valid": bool, "reason": str, "tests": [...], "grep": str,
 *      "narrowed": bool, "dropped": [{"path": str, "reason": str}]}
 * - 4th argument: the same inputs as Markdown for the run summary: the
 *   workflow inputs, the local command and what was left out.
 *
 * A path is kept when it only has the characters [A-Za-z0-9_./-], has no . or
 * .. parts (Playwright reads paths as regexes, so tests/. would match the whole
 * suite), starts with tests/, isn't under tests/enterprise/ (not part of the
 * chrome project) and exists inside tests/ as a folder or a .spec.ts/.spec.js
 * file, symlinks resolved. `valid` is false when there is no block or no path
 * is left: an empty `tests` input runs the whole suite, so a bad suggestion
 * must never turn into an empty one. `narrowed` is false when the suggested
 * grep was dropped, so the paths would run more tests than suggested. Paths
 * and grep are shown in a command devs paste into a terminal, so both only
 * keep shell-safe characters.
 *
 * Usage: node scripts/opencode/check-suggested-inputs.ts <answer.md>
 *   <answer-clean.md> <inputs.json> <inputs.md>
 */

import {
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const BLOCK = /```[ \t]*json[ \t]*\n?([\s\S]*?)```/gi;
const SPEC = /\.spec\.(ts|js)$/;
const SAFE_PATH = /^[A-Za-z0-9_./-]+$/;
// Python's \w: Unicode letters and digits, and the underscore.
const SAFE_GREP = /^[\p{L}\p{N}_ |().*+?:,[\]-]+$/u;
const SAFE_GREP_CHARS = 'letters, digits, spaces and | ( ) . * + ? : , [ ] -';
const MAX_GREP = 200;
// The whitespace Python's str.strip() removes.
const SPACE =
  '\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const LEADING_SPACE = new RegExp(`^[${SPACE}]+`);
const TRAILING_SPACE = new RegExp(`[${SPACE}]+$`);
const SPACES = new RegExp(`[${SPACE}]+`);

export interface Dropped {
  path: string;
  reason: string;
}

export interface Inputs {
  valid: boolean;
  reason: string;
  tests: string[];
  grep: string;
  narrowed: boolean;
  dropped: Dropped[];
}

function emptyInputs(reason = ''): Inputs {
  return { valid: false, reason, tests: [], grep: '', narrowed: true, dropped: [] };
}

function strip(text: string): string {
  return text.replace(LEADING_SPACE, '').replace(TRAILING_SPACE, '');
}

/** The absolute path with symlinks resolved as far as it exists. */
function realPath(path: string): string {
  let existing = resolve(path);
  const rest: string[] = [];
  while (!existsSync(existing) && dirname(existing) !== existing) {
    rest.unshift(basename(existing));
    existing = dirname(existing);
  }
  return join(realpathSync(existing), ...rest);
}

function isDir(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

function isFile(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;
}

/** Returns the cleaned path and why it's dropped, or undefined to keep it. */
export function checkPath(raw: string): [string, string | undefined] {
  let path = strip(raw);
  if (path.startsWith('./')) path = path.slice(2);
  path = path.replace(/\/+$/, '');
  if (!SAFE_PATH.test(path))
    return [path, 'has characters that are not allowed in a path'];
  if (path.split('/').some((part) => part === '.' || part === '..')) {
    return [path, 'has . or .. in it: write the path without them'];
  }
  if (path === 'tests') return [path, 'the whole suite: pick folders or specs'];
  if (!path.startsWith('tests/')) return [path, 'not under tests/'];
  if (path === 'tests/enterprise' || path.startsWith('tests/enterprise/')) {
    return [path, 'tests/enterprise is not part of the chrome project'];
  }
  const root = realPath('tests');
  const target = realPath(path);
  if (target !== root && !target.startsWith(root + sep)) {
    return [path, 'points outside tests/'];
  }
  if (isDir(target)) return [path, undefined];
  if (isFile(target)) return [path, SPEC.test(path) ? undefined : 'not a spec file'];
  return [path, 'does not exist'];
}

/** Returns the cleaned grep and why it's dropped, or undefined to keep it. */
export function checkGrep(raw: unknown): [string, string | undefined] {
  if (raw === undefined || raw === null || raw === '') return ['', undefined];
  if (typeof raw !== 'string') return ['', 'not text'];
  const grep = strip(raw);
  if ([...grep].length > MAX_GREP) return ['', `longer than ${MAX_GREP} characters`];
  if (!SAFE_GREP.test(grep)) {
    return ['', `has characters that are not allowed (only ${SAFE_GREP_CHARS})`];
  }
  try {
    // As Playwright builds it from --grep.
    new RegExp(grep, 'gi');
  } catch {
    return ['', 'not a valid regex'];
  }
  return [grep, undefined];
}

/** Checks the suggested inputs block. */
export function check(data: unknown): Inputs {
  const inputs = emptyInputs();
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    inputs.reason = 'the inputs block is not a JSON object';
    return inputs;
  }
  const block = data as Record<string, unknown>;
  let tests = 'tests' in block ? block.tests : [];
  if (typeof tests === 'string') tests = strip(tests).split(SPACES).filter(Boolean);
  for (const raw of Array.isArray(tests) ? tests : []) {
    if (typeof raw !== 'string' || !strip(raw)) continue;
    const [path, reason] = checkPath(raw);
    if (reason) inputs.dropped.push({ path, reason });
    else if (!inputs.tests.includes(path)) inputs.tests.push(path);
  }
  const [grep, reason] = checkGrep(block.grep);
  inputs.grep = grep;
  if (reason) {
    inputs.dropped.push({ path: 'grep', reason });
    inputs.narrowed = false;
  }
  inputs.valid = inputs.tests.length > 0;
  if (!inputs.valid) inputs.reason = 'no suggested path is valid';
  return inputs;
}

function code(text: string): string {
  return '`' + text.replaceAll('`', "'") + '`';
}

/** The inputs as Markdown for the run summary. */
export function render(inputs: Inputs): string {
  const lines: string[] = [];
  if (inputs.valid) {
    const tests = inputs.tests.join(' ');
    const grepArg = inputs.grep ? ` -g "${inputs.grep}"` : '';
    lines.push(
      '**Workflow inputs** (paths checked) for _Manual Penpot Tests on any environment_:',
      '',
      "- base_url: your environment's URL",
      `- tests: ${code(tests)}`,
      `- grep: ${inputs.grep ? code(inputs.grep) : '(empty)'}`,
      '',
      '**Or locally**, with penpotqa cloned and installed:',
      '',
      '```bash',
      'QASE_MODE=off BASE_URL=<url> LOGIN_PWD=any-value \\',
      `  npx playwright test --project=chrome --grep-invert @external ${tests}${grepArg}`,
      '```',
    );
  } else {
    lines.push(
      `⚠️ **No inputs to run**: ${inputs.reason}. ` +
        "Don't leave `tests` empty, as that runs the whole suite: pick the " +
        'folders or specs from the table above by hand, or ask the QA team.',
    );
  }
  if (inputs.dropped.length) {
    lines.push('', '⚠️ Left out of the inputs:', '');
    lines.push(
      ...inputs.dropped.map((item) => `- ${code(item.path)}: ${item.reason}`),
    );
  }
  if (!inputs.narrowed && inputs.valid) {
    lines.push(
      '',
      'Without the grep, these paths run all their tests, not only the suggested ones.',
    );
  }
  return lines.join('\n') + '\n';
}

/** JSON with 2-space indent and non-ASCII escaped, as Python's json.dumps writes it. */
function toJson(value: unknown): string {
  return JSON.stringify(value, null, 2).replace(
    /[\u0080-\uffff]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

/** Splits the answer into the text without its last JSON block and the checked inputs. */
export function checkAnswer(answer: string): { clean: string; inputs: Inputs } {
  const last = [...answer.matchAll(BLOCK)].at(-1);
  if (!last)
    return { clean: answer, inputs: emptyInputs('the answer has no inputs block') };
  const start = last.index;
  const clean =
    (answer.slice(0, start) + answer.slice(start + last[0].length)).replace(
      TRAILING_SPACE,
      '',
    ) + '\n';
  let data: unknown;
  try {
    data = JSON.parse(last[1]);
  } catch {
    return { clean, inputs: emptyInputs('the inputs block is not valid JSON') };
  }
  return { clean, inputs: check(data) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [answerPath, cleanPath, jsonPath, mdPath] = process.argv.slice(2);
  if (!answerPath || !cleanPath || !jsonPath || !mdPath) {
    throw new Error(
      'Usage: check-suggested-inputs.ts <answer.md> <answer-clean.md> <inputs.json> <inputs.md>',
    );
  }
  // Python read the answer with universal newlines.
  const answer = readFileSync(answerPath, 'utf8').replace(/\r\n?/g, '\n');
  const { clean, inputs } = checkAnswer(answer);
  writeFileSync(cleanPath, clean);
  writeFileSync(jsonPath, toJson(inputs));
  writeFileSync(mdPath, render(inputs));
  const py = (b: boolean) => (b ? 'True' : 'False');
  console.log(
    `valid=${py(inputs.valid)} narrowed=${py(inputs.narrowed)} tests=${inputs.tests.length} ` +
      `dropped=${inputs.dropped.length} ${inputs.reason}`,
  );
}
