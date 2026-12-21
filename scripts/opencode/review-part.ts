/**
 * Reviews one diff part: runs OpenCode on <part>.prompt and writes the model's
 * answer to <part>.answer. With no answer (the model can spend its whole output
 * budget reasoning), the part is split by hunks into parts of about half its
 * size (two or three) and each one is reviewed the same way, at most twice
 * (15 KB -> ~7 KB -> ~3.5 KB), so a model that never answers can't burn tokens
 * for the whole step. A part that can't be split again and has no answer gets
 * a <part>.failed marker holding why the last attempt had no answer (finish
 * reason and tokens), which the review reports. Every attempt's events go to
 * <part>.events, so the token count includes the failed ones.
 *
 * Usage: node scripts/opencode/review-part.ts <part>.prompt
 * (run from the repo root; needs MODEL and EFFORT)
 */

import { spawnSync } from 'node:child_process';
import {
  closeSync,
  openSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildPrompt } from './build-prompt.ts';
import { splitDiff } from './split-diff.ts';

/** How many times a part with no answer is split again. */
const MAX_DEPTH = 2;

/** The fields of an OpenCode `--format json` event this script reads. */
interface OpenCodeEvent {
  type?: string;
  part?: {
    text?: unknown;
    reason?: unknown;
    tokens?: { input?: unknown; output?: unknown; reasoning?: unknown };
  };
}

/**
 * Reads the events file, one JSON value per line. Returns undefined when a line
 * isn't JSON or an event isn't an object, as `jq` failed on those.
 */
export function readEvents(text: string): OpenCodeEvent[] | undefined {
  const events: OpenCodeEvent[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      return undefined;
    }
    if (event === null) {
      events.push({});
    } else if (typeof event === 'object' && !Array.isArray(event)) {
      events.push(event as OpenCodeEvent);
    } else {
      return undefined;
    }
  }
  return events;
}

/** The text of the last `text` event, or undefined when there is none. */
export function answerOf(events: OpenCodeEvent[]): string | undefined {
  const texts = events.filter((e) => e.type === 'text').map((e) => e.part?.text);
  const last = texts.at(-1);
  if (last === undefined || last === null || last === false) return undefined;
  return typeof last === 'string' ? last : JSON.stringify(last);
}

/** A value as `jq` string interpolation prints it. */
function str(value: unknown): string {
  if (value === undefined) return 'null';
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** A value or its fallback, as `jq`'s `//` (null and false fall back). */
function or<T, F>(value: T | null | undefined | false, fallback: F): T | F {
  return value === undefined || value === null || value === false ? fallback : value;
}

/**
 * Why a run had no answer: the finish reason when the last event is a
 * step_finish that isn't `tool-calls`, otherwise "unknown" and the last event
 * seen, plus the tokens of the last step_finish.
 */
export function whyNoAnswer(events: OpenCodeEvent[] | undefined): string {
  if (!events) return 'reason=unknown last=none';
  const last = events.at(-1);
  const step = events.filter((e) => e.type === 'step_finish').at(-1);
  const part: NonNullable<OpenCodeEvent['part']> = or(step?.part, {});
  const reason =
    last?.type === 'step_finish' && or(part.reason, 'tool-calls') !== 'tool-calls'
      ? `reason=${str(part.reason)}`
      : `reason=unknown last=${str(or(last?.type, 'none'))}` +
        (last?.type === 'step_finish' ? `:${str(part.reason)}` : '');
  const tokens: NonNullable<typeof part.tokens> = or(part.tokens, {});
  return (
    `${reason} input=${str(or(tokens.input, 0))}` +
    ` output=${str(or(tokens.output, 0))}` +
    ` reasoning=${str(or(tokens.reasoning, 0))}`
  );
}

/** Prints the first 400 bytes of each line of the events file. */
function printEventStarts(eventsPath: string): void {
  const text = readFileSync(eventsPath);
  let start = 0;
  while (start < text.length) {
    let end = text.indexOf(0x0a, start);
    if (end === -1) end = text.length;
    process.stdout.write(text.subarray(start, Math.min(end, start + 400)));
    process.stdout.write('\n');
    start = end + 1;
  }
}

/** Runs OpenCode on the prompt; its JSON events go to <part>.events. */
function runOpenCode(base: string, model: string, effort: string): void {
  const input = openSync(`${base}.prompt`, 'r');
  const output = openSync(`${base}.events`, 'w');
  try {
    spawnSync(
      'opencode',
      ['run', '--pure', '--model', model, '--variant', effort, '--format', 'json'],
      {
        stdio: [input, output, 'inherit'],
        // Each part keeps its own OpenCode data, so parallel runs don't share
        // a database.
        env: {
          ...process.env,
          XDG_DATA_HOME: `${base}.data`,
          XDG_STATE_HOME: `${base}.state`,
          XDG_CACHE_HOME: `${base}.cache`,
        },
      },
    );
  } finally {
    closeSync(input);
    closeSync(output);
  }
}

/** Reviews the part at <base>.prompt, splitting it when there's no answer. */
export function reviewPart(
  promptPath: string,
  model: string,
  effort: string,
  depth = 0,
): void {
  const base = promptPath.replace(/\.prompt$/, '');
  const name = basename(base);

  runOpenCode(base, model, effort);
  const events = readEvents(readFileSync(`${base}.events`, 'utf8'));
  const answer = events && answerOf(events);
  if (answer !== undefined) {
    writeFileSync(`${base}.answer`, `${answer}\n`);
    console.log(`${name}: answered`);
    return;
  }
  rmSync(`${base}.answer`, { force: true });
  const why = whyNoAnswer(events);
  // Print why and the start of each event (tools, errors).
  console.log(`${name}: no text, ${why}`);
  printEventStarts(`${base}.events`);

  const size = statSync(`${base}.diff`).size;
  const parts =
    depth < MAX_DEPTH
      ? splitDiff(readFileSync(`${base}.diff`, 'utf8'), Math.floor((size + 1) / 2))
      : [];
  if (parts.length < 2) {
    console.log(`${name}: can't be split again, not reviewed`);
    writeFileSync(`${base}.failed`, `${why}\n`);
    return;
  }
  console.log(`${name}: split into ${parts.length} parts`);
  parts.forEach((part, index) => {
    // Parts are named after their parent: part-003-001, part-003-002...
    const child = join(
      dirname(base),
      `${name}-${String(index + 1).padStart(3, '0')}`,
    );
    writeFileSync(`${child}.diff`, part);
    writeFileSync(`${child}.prompt`, buildPrompt(`${child}.diff`));
    reviewPart(`${child}.prompt`, model, effort, depth + 1);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [promptPath] = process.argv.slice(2);
  const { MODEL, EFFORT } = process.env;
  if (!promptPath || !MODEL || !EFFORT) {
    throw new Error('Usage: MODEL=… EFFORT=… review-part.ts <part>.prompt');
  }
  reviewPart(promptPath, MODEL, EFFORT);
}
