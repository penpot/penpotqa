#!/usr/bin/env npx tsx
/**
 * Labels the failed and flaky tests of an any-env run (see
 * .github/actions/run-penpotqa) so a dev can tell whether a failure comes from
 * their branch, and writes the result as a Markdown section for the run summary.
 *
 *   npx tsx scripts/any-env/classify-failures.ts \
 *     --results playwright-report/results.json \
 *     --pre-results /tmp/pre-results.json \
 *     --pre-run-id 48736736625 \
 *     --pre-version 2.20.0-RC7-15-g2c56d02c306 \
 *     --tested-version 2.21.0-RC1-3-g6510146edf0 \
 *     --out /tmp/failure-labels.md \
 *     --github-output "$GITHUB_OUTPUT" \
 *     --json-out /tmp/failures.json
 *
 * Compares each test with the latest daily PRE run (its results.json, matched
 * by spec file and title) and with the public flaky-history.json written by
 * scripts/github-dashboard/flaky-tally.ts (matched by Qase ID):
 *
 *   🔴 New failure        failed here, not failing on PRE, not a known flaky
 *   🔵 Also fails on PRE  failed here and on the latest PRE run
 *   🟠 Known flaky        failed here, passed on PRE, fails now and then on PRE
 *   🟡 Flaky              failed, then passed on retry
 *
 * Missing PRE results or history only drop the labels that need them. With
 * --github-output, the number of new failures is written as `new-failures`.
 * With --json-out, the failed and flaky tests are also written as JSON, grouped
 * by their first error line, for the AI hints of the any-env workflow. URLs
 * in the error messages are replaced with <url>, so the environment's address
 * isn't sent to the model. Each 🔴 group carries the code of its first test
 * (the test block and the lines where it fails), so the model doesn't have to
 * open files; the other groups keep only the first error line.
 *
 * Runs on the repo's Node version (.nvmrc), no dependencies.
 */

import * as fs from 'node:fs';
import * as nodePath from 'node:path';
import { blockAt, codeAround } from '../lib/code-snippet';
import { fetchKnownFlaky } from '../lib/flaky-history';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const RESULTS_PATH = arg('results', 'playwright-report/results.json');
const PRE_RESULTS_PATH = arg('pre-results', '');
const PRE_RUN_ID = arg('pre-run-id', '');
const OUT_PATH = arg('out', 'failure-labels.md');
const GITHUB_OUTPUT_PATH = arg('github-output', '');
const PRE_VERSION = arg('pre-version', '');
const TESTED_VERSION = arg('tested-version', '');
const JSON_OUT_PATH = arg('json-out', '');

if (!process.env.AWS_S3_BUCKET) throw new Error('AWS_S3_BUCKET is not set');
const REPORTS_URL = `https://${process.env.AWS_S3_BUCKET}.s3.amazonaws.com`;
const MAX_ROWS = 50;
const PRE_MAX_AGE_DAYS = 2;
const MAX_GROUPS = 30;
const MAX_TESTS_PER_GROUP = 10;
const MAX_ERROR_LINES = 15;
const MAX_ERROR_CHARS = 1500;

type Label = 'new' | 'pre' | 'known' | 'flaky';

const LABELS: Record<Label, string> = {
  new: '🔴 New failure',
  pre: '🔵 Also fails on PRE',
  known: '🟠 Known flaky',
  flaky: '🟡 Flaky',
};

const ORDER: Label[] = ['new', 'pre', 'known', 'flaky'];

interface TestOutcome {
  key: string;
  file: string;
  title: string;
  qaseId?: string;
  line?: number;
  failed: boolean;
  flaky: boolean;
  error?: string;
  location?: string;
}

interface Row {
  label: Label;
  file: string;
  title: string;
  count: number;
}

/**
 * Qase links live either in annotations ({type:'QaseID', description:'123'})
 * or in the title ("... (Qase ID: 123)"). Same extraction as flaky-tally.ts,
 * so the ids match the keys of flaky-history.json.
 */
function extractQaseId(
  title: string,
  annotations: Array<{ type?: string; description?: string }>,
): string | undefined {
  const qaseAnnotation = annotations.find((annotation) =>
    /qase/i.test(annotation?.type ?? ''),
  );
  if (qaseAnnotation?.description) return String(qaseAnnotation.description);
  const titleMatch =
    title.match(/\(\s*Qase(?:\s*ID)?\s*[:=]?\s*([\w-]+)\s*\)/i) ??
    title.match(/^([A-Z][A-Z0-9]+-\d+)\s*[:.]/);
  return titleMatch?.[1];
}

function stripAnsi(text: string): string {
  return text.replace(/\u001b\[[0-9;]*m/g, '');
}

function errorOf(attempt: any): { error?: string; location?: string } {
  const error = attempt?.error ?? attempt?.errors?.[0];
  if (!error) return {};
  const message = stripAnsi(error.message ?? '')
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>()]+/gi, '<url>')
    .split('\n')
    .slice(0, MAX_ERROR_LINES)
    .join('\n')
    .slice(0, MAX_ERROR_CHARS);
  const file: string | undefined = error.location?.file;
  const relative =
    file && nodePath.isAbsolute(file)
      ? nodePath.relative(process.cwd(), file)
      : file;
  const inRepo = relative?.startsWith('..')
    ? relative.match(/(?:^|\/)((?:pages|tests|helpers)\/.+|fixtures\.ts)$/)?.[1]
    : relative;
  const location = inRepo ? `${inRepo}:${error.location.line}` : undefined;
  return { error: message, location };
}

function walkSuites(suite: any, path: string[], out: TestOutcome[]) {
  for (const child of suite.suites ?? [])
    walkSuites(child, [...path, child.title], out);
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const results = test.results ?? [];
      const last = results[results.length - 1];
      if (!last) continue;
      const everFailed = results.some(
        (attempt: any) =>
          attempt.status === 'failed' || attempt.status === 'timedOut',
      );
      const failed = test.status === 'unexpected';
      const flaky =
        !failed &&
        (test.status === 'flaky' || (everFailed && last.status === 'passed'));
      const title = [...path.filter(Boolean), spec.title].join(' › ');
      const failedAttempt = failed
        ? last
        : results.find(
            (attempt: any) =>
              attempt.status === 'failed' || attempt.status === 'timedOut',
          );
      out.push({
        key: `${spec.file} :: ${title}`,
        file: spec.file,
        title,
        qaseId: extractQaseId(spec.title, test.annotations ?? []),
        line: spec.line,
        failed,
        flaky,
        ...(failed || flaky ? errorOf(failedAttempt) : {}),
      });
    }
  }
}

function readOutcomes(path: string): TestOutcome[] {
  const json = JSON.parse(fs.readFileSync(path, 'utf-8'));
  const out: TestOutcome[] = [];
  for (const suite of json.suites ?? []) walkSuites(suite, [], out);
  return out;
}

interface PreRun {
  failing: Set<string>;
  startTime?: string;
}

function readPreRun(): PreRun | undefined {
  if (!PRE_RESULTS_PATH || !fs.existsSync(PRE_RESULTS_PATH)) return undefined;
  try {
    const json = JSON.parse(fs.readFileSync(PRE_RESULTS_PATH, 'utf-8'));
    const failing = new Set(
      readOutcomes(PRE_RESULTS_PATH)
        .filter((outcome) => outcome.failed)
        .map((outcome) => outcome.key),
    );
    return { failing, startTime: json.stats?.startTime };
  } catch {
    return undefined;
  }
}

function labelFor(
  outcome: TestOutcome,
  preFailing: Set<string> | undefined,
  knownFlaky: Set<string> | undefined,
): Label {
  if (outcome.flaky) return 'flaky';
  if (preFailing?.has(outcome.key)) return 'pre';
  if (outcome.qaseId && knownFlaky?.has(outcome.qaseId)) return 'known';
  return 'new';
}

function commitOf(version: string): string | undefined {
  return version.match(/-g([0-9a-f]{7,40})$/)?.[1];
}

function compareLink(): string | undefined {
  const preCommit = commitOf(PRE_VERSION);
  const testedCommit = commitOf(TESTED_VERSION);
  if (!preCommit || !testedCommit || preCommit === testedCommit) return undefined;
  return `https://github.com/penpot/penpot/compare/${preCommit}...${testedCommit}`;
}

function cell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function buildRows(
  outcomes: TestOutcome[],
  preFailing: Set<string> | undefined,
  knownFlaky: Set<string> | undefined,
): Row[] {
  const rows = new Map<string, Row>();
  for (const outcome of outcomes) {
    if (!outcome.failed && !outcome.flaky) continue;
    const label = labelFor(outcome, preFailing, knownFlaky);
    const id = `${label} ${outcome.key}`;
    const row = rows.get(id);
    if (row) row.count += 1;
    else rows.set(id, { label, file: outcome.file, title: outcome.title, count: 1 });
  }
  return [...rows.values()].sort(
    (a, b) =>
      ORDER.indexOf(a.label) - ORDER.indexOf(b.label) ||
      a.file.localeCompare(b.file) ||
      a.title.localeCompare(b.title),
  );
}

function render(
  rows: Row[],
  pre: PreRun | undefined,
  knownFlaky: Set<string> | undefined,
): string {
  const lines = ['', '#### Failures by label', ''];
  const counts = ORDER.map(
    (label) => [label, rows.filter((row) => row.label === label).length] as const,
  )
    .filter(([, count]) => count > 0)
    .map(([label, count]) => `${LABELS[label]}: ${count}`);
  lines.push(counts.join(' · '), '');
  lines.push('| Label | Test | Spec |', '|---|---|---|');
  for (const row of rows.slice(0, MAX_ROWS)) {
    const times = row.count > 1 ? ` (×${row.count})` : '';
    lines.push(
      `| ${LABELS[row.label]} | ${cell(row.title)}${times} | \`${cell(row.file)}\` |`,
    );
  }
  if (rows.length > MAX_ROWS)
    lines.push('', `_${rows.length - MAX_ROWS} more in the report._`);
  lines.push('');
  if (pre && PRE_RUN_ID) {
    lines.push(
      `- Compared with the daily PRE run of ${pre.startTime?.slice(0, 10) ?? 'unknown date'}` +
        (PRE_VERSION ? ` (\`${PRE_VERSION}\`)` : '') +
        ': ' +
        `[report](${REPORTS_URL}/run-${PRE_RUN_ID}/index.html) · ` +
        `[run](https://github.com/penpot/penpotqa/actions/runs/${PRE_RUN_ID}).`,
    );
    const ageDays = pre.startTime
      ? Math.floor((Date.now() - Date.parse(pre.startTime)) / 86_400_000)
      : undefined;
    if (ageDays !== undefined && ageDays > PRE_MAX_AGE_DAYS)
      lines.push(
        `- ⚠️ That PRE run is ${ageDays} days old: PRE may have changed since, so the labels are less reliable.`,
      );
    lines.push(
      '- PRE runs another Penpot version, so a 🔴 new failure is probably, not surely, caused by this branch.',
    );
    const link = compareLink();
    if (link)
      lines.push(
        `- [What changed between PRE and the version tested](${link}): commits that can also explain a 🔴 new failure.`,
      );
  } else {
    lines.push(
      '- ⚠️ The latest PRE results were not available: 🔵 labels are missing.',
    );
  }
  if (!knownFlaky)
    lines.push('- ⚠️ The flaky history was not available: 🟠 labels are missing.');
  return `${lines.join('\n')}\n`;
}

interface FailureGroup {
  label: Label;
  labelText: string;
  error: string;
  location?: string;
  count: number;
  tests: Array<{ title: string; spec: string; passedOnRetry: boolean }>;
  code?: string;
}

/**
 * The test block of a failing test and the lines around its error location,
 * as one numbered snippet, so the model doesn't need to open the files.
 */
function codeOf(outcome: TestOutcome): string | undefined {
  const parts: string[] = [];
  const spec = `tests/${outcome.file}`;
  const test = outcome.line
    ? blockAt(spec, outcome.line, { maxLines: 25 })
    : undefined;
  if (test) parts.push(`${spec}:${outcome.line}\n${test}`);
  const [path, line] = outcome.location?.split(':') ?? [];
  const inTest = path === spec && test?.includes(` ${line} | `);
  const around =
    path && line && !inTest
      ? codeAround(path, Number(line), { before: 8, after: 3 })
      : undefined;
  if (around) parts.push(`${outcome.location}\n${around}`);
  return parts.length ? parts.join('\n\n') : undefined;
}

function buildGroups(
  outcomes: TestOutcome[],
  preFailing: Set<string> | undefined,
  knownFlaky: Set<string> | undefined,
): FailureGroup[] {
  const groups = new Map<string, FailureGroup>();
  for (const outcome of outcomes) {
    if (!outcome.failed && !outcome.flaky) continue;
    const label = labelFor(outcome, preFailing, knownFlaky);
    const error = outcome.error || 'No error message';
    const firstLine = error.split('\n')[0].replace(/\d+/g, 'N');
    const id = `${label} ${firstLine}`;
    // Only the 🔴 groups get an explanation: the others need just one line.
    const group = groups.get(id) ?? {
      label,
      labelText: LABELS[label],
      error: label === 'new' ? error : error.split('\n')[0],
      location: outcome.location,
      count: 0,
      tests: [],
      ...(label === 'new' && { code: codeOf(outcome) }),
    };
    group.count += 1;
    const spec = `tests/${outcome.file}${outcome.line ? `:${outcome.line}` : ''}`;
    if (
      group.tests.length < MAX_TESTS_PER_GROUP &&
      !group.tests.some((test) => test.title === outcome.title && test.spec === spec)
    )
      group.tests.push({ title: outcome.title, spec, passedOnRetry: outcome.flaky });
    groups.set(id, group);
  }
  return [...groups.values()].sort(
    (a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label) || b.count - a.count,
  );
}

async function main() {
  const outcomes = readOutcomes(RESULTS_PATH);
  const pre = readPreRun();
  const knownFlaky = await fetchKnownFlaky(REPORTS_URL);
  const rows = buildRows(outcomes, pre?.failing, knownFlaky);
  const newFailures = rows.filter((row) => row.label === 'new').length;
  fs.writeFileSync(OUT_PATH, rows.length ? render(rows, pre, knownFlaky) : '');
  if (GITHUB_OUTPUT_PATH)
    fs.appendFileSync(GITHUB_OUTPUT_PATH, `new-failures=${newFailures}\n`);
  if (JSON_OUT_PATH) {
    const groups = buildGroups(outcomes, pre?.failing, knownFlaky);
    fs.writeFileSync(
      JSON_OUT_PATH,
      JSON.stringify(
        {
          groups: groups.slice(0, MAX_GROUPS),
          omittedGroups: Math.max(0, groups.length - MAX_GROUPS),
          preCompared: Boolean(pre && PRE_RUN_ID),
          preVersion: PRE_VERSION || undefined,
          testedVersion: TESTED_VERSION || undefined,
        },
        // Compact: indentation would only add tokens to the prompt.
      ),
    );
  }
  console.log(
    `✔ ${OUT_PATH}: ${rows.length} labelled tests, ${newFailures} new failures`,
  );
}

main();
