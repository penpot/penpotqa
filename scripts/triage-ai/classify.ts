#!/usr/bin/env npx tsx
/**
 * AI triage of the new clusters of a release triage (Taiga #3035): a verdict
 * per cluster (legit-change, bug, flaky, env or unknown) with its confidence
 * and evidence.
 *
 *   npx tsx scripts/triage-ai/classify.ts \
 *     --clusters .triage/clusters.json \
 *     --out .triage/verdicts.json \
 *     --runner claude|opencode|none \
 *     [--model sonnet] [--effort high] [--max-clusters 10] [--code-ref <sha>]
 *
 * Environment failures and flaky tests are decided without AI (evidence.ts).
 * For the rest, evidence.ts collects the evidence and one prompt per cluster
 * (prompt.md + the evidence, under 15 KB) goes to the model, with no tools:
 *
 * - claude: the Claude Code CLI (`claude -p`), for local runs;
 * - opencode: the OpenCode CLI, as the triage-ai action runs it in CI (needs
 *   MODEL and OPENCODE_GO_API_KEY; OPENCODE_CONFIG defaults to opencode.json);
 * - none: only writes the prompts, to review them without spending tokens.
 *
 * The answer is checked against verdict.schema.json, and the hard rule is
 * applied here, not trusted to the model: a legit-change must cite a commit
 * from the evidence, or it becomes unknown. Prompts and raw answers are kept
 * next to --out, in ai/.
 *
 * --code-ref reads the test code from a penpotqa commit (the one the run
 * used), instead of the working tree. Reads the flaky history from the
 * reports bucket (AWS_S3_BUCKET) and GitHub with GITHUB_TOKEN or GH_TOKEN.
 * How to run it and what it writes: README.md.
 */

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as nodePath from 'node:path';
import { fetchKnownFlaky } from '../lib/flaky-history';
import {
  ChangesInput,
  ClusterInput,
  collectEvidence,
  Confidence,
  Evidence,
  MAX_ERROR_CHARS,
  notes,
  preClassify,
  Verdict,
} from './evidence';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] !== undefined
    ? process.argv[i + 1]
    : fallback;
}

const HERE = __dirname;
const CLUSTERS_PATH = arg('clusters', '.triage/clusters.json');
const OUT_PATH = arg('out', '.triage/verdicts.json');
const RUNNERS = ['claude', 'opencode', 'none'] as const;
const RUNNER = arg('runner', 'none') as (typeof RUNNERS)[number];
const MODEL = arg(
  'model',
  RUNNER === 'claude' ? 'sonnet' : (process.env.MODEL ?? ''),
);
if (!RUNNERS.includes(RUNNER)) {
  console.error(`Unknown --runner "${RUNNER}": use claude, opencode or none.`);
  process.exit(1);
}
if (RUNNER === 'opencode' && !MODEL) {
  console.error(
    '--runner opencode needs a model: pass --model or set MODEL (CI uses vars.OPENCODE_MODEL).',
  );
  process.exit(1);
}
const EFFORT = arg('effort', process.env.EFFORT ?? 'high');
const MAX_CLUSTERS = Number(arg('max-clusters', '10'));
const CODE_REF = arg('code-ref', '');
const MAX_PROMPT_BYTES = 15_000;
const AI_DIR = nodePath.join(nodePath.dirname(OUT_PATH), 'ai');

const VERDICTS: Verdict[] = ['legit-change', 'bug', 'flaky', 'env', 'unknown'];
const CONFIDENCES: Confidence[] = ['high', 'medium', 'low'];

interface SuspectedCommit {
  sha: string;
  pr?: number;
  why: string;
}

interface Answer {
  verdict: Verdict;
  confidence: Confidence;
  summary: string;
  evidence: string[];
  suspectedCommits: SuspectedCommit[];
  testFix?: string;
  bugReport?: { title: string; steps: string[]; expected: string; actual: string };
}

interface ClusterVerdict extends Answer {
  fingerprint: string;
  taskRefs: number[];
  tests: Array<{ title: string; file: string; qaseId?: string }>;
  source: 'rule' | 'ai' | 'none' | 'error';
  promptBytes?: number;
  tokens?: number;
  costUsd?: number;
  checks?: string[];
  knownIssues?: number[];
}

// ---------- Prompt ----------

function fence(text: string, lang = ''): string {
  return `\`\`\`${lang}\n${text.replace(/```/g, "'''")}\n\`\`\``;
}

function commitLine(c: {
  repo?: string;
  sha: string;
  title: string;
  pr?: number;
}): string {
  return `${c.repo ? `${c.repo} ` : ''}\`${c.sha}\` ${c.title}${c.pr && !c.title.includes(`#${c.pr}`) ? ` (PR #${c.pr})` : ''}`;
}

/**
 * The prompt of a cluster. `level` drops the least useful evidence first
 * (issues, CHANGES.md, unmatched commits, then shorter diffs and code) until
 * it fits MAX_PROMPT_BYTES.
 */
function buildPrompt(
  rules: string,
  cluster: ClusterInput,
  changes: ChangesInput | null,
  ev: Evidence,
  level: number,
): string {
  const out: string[] = [rules.trimEnd(), ''];
  out.push('## Failure', '');
  out.push(
    `${cluster.tests.length} test(s) in ${cluster.files.map((f) => `\`tests/${f}\``).join(', ')}:`,
  );
  for (const t of cluster.tests.slice(0, 6))
    out.push(`- ${t.title}${t.flaky ? ' (passed on retry)' : ''}`);
  out.push(
    '',
    'Error of the first test:',
    fence(cluster.errorSample.slice(0, level >= 4 ? 900 : MAX_ERROR_CHARS)),
  );
  if (ev.texts.expected || ev.texts.received)
    out.push(
      '',
      `Expected: "${ev.texts.expected ?? ''}"`,
      `Received: "${ev.texts.received ?? ''}"`,
    );
  if (ev.signals.length)
    out.push('', '## Signals', '', ...ev.signals.map((s) => `- ${s}`));
  if (ev.knownIssues.length)
    out.push(
      '',
      '## Bugs already reported by QA for these tests (penpot/penpot)',
      '',
      ...ev.knownIssues.map(
        (i) =>
          `- #${i.number} ${i.title} (${i.state === 'open' ? 'open' : `closed ${i.closedAt ?? ''}`.trim()})`,
      ),
    );

  if (ev.code.length) {
    out.push('', '## Test code (penpotqa)');
    for (const block of ev.code.slice(0, level >= 5 ? 2 : 4))
      out.push('', `${block.path}:${block.line}`, fence(block.code, 'ts'));
  }

  if (ev.history.length) {
    out.push(
      '',
      '## Recent penpotqa changes to this test and its page objects',
      '',
      'Newest first. A fix for an earlier Penpot change is already done; a recent test change can itself be the cause.',
      '',
    );
    for (const h of ev.history.slice(0, level >= 3 ? 3 : 6))
      out.push(
        `- ${h.date} \`${h.sha}\` ${h.subject}${h.why && level < 4 ? `\n  ${h.why}` : ''}`,
      );
  }

  out.push('', '## Penpot changes', '');
  if (!changes) {
    out.push(
      'No Penpot range available: the commits that went into this version are unknown.',
    );
  } else {
    out.push(
      `Range ${changes.base ?? '?'}...${changes.head ?? '?'}: ${changes.total ?? '?'} commits (${changes.reason}).`,
    );
    if (ev.nitrate)
      out.push(
        `Enterprise test: penpot-nitrate (the Enterprise features, released with Penpot) range ${ev.nitrate.base}...${ev.nitrate.head}: ${ev.nitrate.total} commits. Commits marked penpot-nitrate come from it.`,
      );
    if (ev.uiFiles.length)
      out.push(
        `Penpot UI files behind the locator's CSS classes: ${ev.uiFiles.map((f) => `\`${f}\``).join(', ')}.`,
      );
    if (ev.keyFiles.length)
      out.push(
        `Penpot files that use the locator's test ids or the translation keys of its texts: ${ev.keyFiles.map((f) => `\`${f}\``).join(', ')}.`,
      );
    if (ev.translations.length) {
      out.push('', '### Translation texts in the error and the locator (en.po)', '');
      const where = (side: string) =>
        side === 'both'
          ? 'in the expected and received text'
          : side === 'locator'
            ? 'the name the locator looks for'
            : `in the ${side} text`;
      const how = (t: (typeof ev.translations)[number]) =>
        t.status === 'changed'
          ? `, changed in the range from "${t.before}"`
          : t.status === 'removed'
            ? ', removed in the range'
            : t.status === 'added'
              ? ', added in the range'
              : t.status === 'unchanged'
                ? ', unchanged in the range'
                : '';
      for (const t of ev.translations)
        out.push(`- \`${t.key}\` = "${t.text}" (${where(t.side)}${how(t)})`);
    }
    out.push(
      '',
      `### Commits whose diff mentions the error's texts, keys or classes`,
      '',
    );
    if (!ev.matchedCommits.length) out.push('None.');
    for (const c of ev.matchedCommits) {
      out.push(`#### ${commitLine(c)}`, `Matches: ${c.matches.join(', ')}`);
      const hunks = level >= 4 ? c.hunks.slice(0, 600) : c.hunks;
      if (hunks) out.push(fence(hunks, 'diff'));
    }
    if (level < 3 || ev.otherCommits.length) {
      out.push('', '### Commits that touched these files, no matching line', '');
      const others = level >= 3 ? ev.otherCommits.slice(0, 4) : ev.otherCommits;
      if (!others.length) out.push('None.');
      for (const c of others)
        out.push(
          `- ${commitLine(c)} (${c.files.map((f) => f.split('/').pop()).join(', ')})`,
        );
    }
    out.push('', `${ev.commitsChecked} commit(s) of the range were checked.`);
    if (level < 3 && ev.titleCommits.length) {
      out.push(
        '',
        '### Commits whose title names the area (title only, may be unrelated)',
        '',
      );
      for (const c of ev.titleCommits)
        out.push(
          `- ${commitLine({ ...c, sha: c.sha.slice(0, 10) })} (${c.words.join(', ')})`,
        );
    }
    if (level < 2 && ev.changelog.length)
      out.push(
        '',
        '### CHANGES.md lines about this area (may be unrelated)',
        '',
        ...ev.changelog,
      );
  }
  if (level < 1 && ev.issues.length) {
    out.push(
      '',
      `### Open issues for "${ev.issueQuery.join(' ')}" (may be unrelated)`,
      '',
    );
    for (const i of ev.issues) out.push(`- ${i.repo}#${i.number} ${i.title}`);
  }
  return `${out.join('\n')}\n`;
}

function fitPrompt(
  rules: string,
  cluster: ClusterInput,
  changes: ChangesInput | null,
  ev: Evidence,
): string {
  let prompt = '';
  for (let level = 0; level <= 5; level++) {
    prompt = buildPrompt(rules, cluster, changes, ev, level);
    if (Buffer.byteLength(prompt) <= MAX_PROMPT_BYTES) break;
  }
  return prompt;
}

// ---------- Runners ----------

interface RunResult {
  text?: string;
  structured?: unknown;
  tokens?: number;
  costUsd?: number;
  raw: string;
  /** The CLI didn't run or was stopped: not installed (ENOENT), timeout. */
  error?: string;
}

function runClaude(prompt: string, schema: string): RunResult {
  // From an empty folder, so no CLAUDE.md or project settings reach the model.
  const res = spawnSync(
    'claude',
    [
      '-p',
      '--model',
      MODEL,
      '--tools',
      '',
      '--strict-mcp-config',
      '--no-session-persistence',
      '--output-format',
      'json',
      '--json-schema',
      schema,
    ],
    {
      input: prompt,
      encoding: 'utf-8',
      cwd: fs.mkdtempSync(nodePath.join(os.tmpdir(), 'triage-ai-')),
      maxBuffer: 20 * 1024 * 1024,
      timeout: 600_000,
    },
  );
  const raw = `${res.stdout ?? ''}${res.stderr ? `\n[stderr]\n${res.stderr}` : ''}`;
  if (res.error)
    return { raw: `${res.error.message}\n${raw}`, error: res.error.message };
  try {
    const json = JSON.parse(res.stdout);
    const usage = json.usage ?? {};
    return {
      structured: json.structured_output,
      text: json.result,
      tokens:
        (usage.input_tokens ?? 0) +
        (usage.output_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0),
      costUsd: json.total_cost_usd,
      raw,
    };
  } catch {
    return { raw };
  }
}

function runOpencode(prompt: string): RunResult {
  const env = {
    ...process.env,
    // opencode.json reads the model from MODEL: same one as --model.
    MODEL,
    OPENCODE_CONFIG:
      process.env.OPENCODE_CONFIG ?? nodePath.join(HERE, 'opencode.json'),
    OPENCODE_DISABLE_AUTOUPDATE: 'true',
    OPENCODE_DISABLE_PROJECT_CONFIG: 'true',
  };
  const res = spawnSync(
    'opencode',
    ['run', '--pure', '--model', MODEL, '--variant', EFFORT, '--format', 'json'],
    {
      input: prompt,
      encoding: 'utf-8',
      env,
      maxBuffer: 20 * 1024 * 1024,
      timeout: 600_000,
    },
  );
  const raw = `${res.stdout ?? ''}${res.stderr ? `\n[stderr]\n${res.stderr}` : ''}`;
  if (res.error)
    return { raw: `${res.error.message}\n${raw}`, error: res.error.message };
  const events = (res.stdout ?? '')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
  const texts = events
    .filter((e) => e.type === 'text')
    .map((e) => e.part?.text ?? '');
  const tokens = events
    .filter((e) => e.type === 'step_finish')
    .reduce((sum, e) => {
      const t = e.part?.tokens ?? {};
      return (
        sum +
        (t.input ?? 0) +
        (t.output ?? 0) +
        (t.reasoning ?? 0) +
        (t.cache?.read ?? 0) +
        (t.cache?.write ?? 0)
      );
    }, 0);
  return { text: texts[texts.length - 1], tokens, raw };
}

// ---------- Answer checks ----------

function parseAnswer(result: RunResult): unknown {
  if (result.structured && typeof result.structured === 'object')
    return result.structured;
  const text = result.text ?? '';
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('no JSON object in the answer');
  return JSON.parse(text.slice(start, end + 1));
}

/** Checks the answer against verdict.schema.json (by hand: no dependencies). */
function validate(value: unknown): Answer {
  const a = value as Record<string, any>;
  const problems: string[] = [];
  if (!a || typeof a !== 'object') throw new Error('the answer is not an object');
  if (!VERDICTS.includes(a.verdict)) problems.push(`verdict "${a.verdict}"`);
  if (!CONFIDENCES.includes(a.confidence))
    problems.push(`confidence "${a.confidence}"`);
  if (typeof a.summary !== 'string' || !a.summary) problems.push('summary');
  if (
    !Array.isArray(a.evidence) ||
    a.evidence.some((e: unknown) => typeof e !== 'string')
  )
    problems.push('evidence');
  if (
    !Array.isArray(a.suspectedCommits) ||
    a.suspectedCommits.some(
      (c: any) => typeof c?.sha !== 'string' || typeof c?.why !== 'string',
    )
  )
    problems.push('suspectedCommits');
  if (
    a.bugReport !== undefined &&
    (typeof a.bugReport?.title !== 'string' ||
      !Array.isArray(a.bugReport?.steps) ||
      typeof a.bugReport?.expected !== 'string' ||
      typeof a.bugReport?.actual !== 'string')
  )
    problems.push('bugReport');
  if (problems.length) throw new Error(`invalid answer: ${problems.join(', ')}`);
  return {
    verdict: a.verdict,
    confidence: a.confidence,
    summary: a.summary,
    evidence: a.evidence.slice(0, 3),
    suspectedCommits: a.suspectedCommits.slice(0, 3),
    ...(typeof a.testFix === 'string' && a.testFix && { testFix: a.testFix }),
    ...(a.bugReport && { bugReport: a.bugReport }),
  };
}

/**
 * Keeps only the suspected commits that are in the evidence, and turns a
 * legit-change without one into unknown.
 */
function applyHardRule(
  answer: Answer,
  ev: Evidence,
): { answer: Answer; checks: string[] } {
  const known = [
    ...ev.matchedCommits,
    ...ev.otherCommits,
    ...ev.titleCommits.map((c) => ({ ...c, sha: c.sha.slice(0, 10) })),
  ];
  const isIn = (c: SuspectedCommit, list: Array<{ sha: string; pr?: number }>) =>
    list.some(
      (k) =>
        (c.sha.length >= 7 &&
          (k.sha.startsWith(c.sha.slice(0, 10)) || c.sha.startsWith(k.sha))) ||
        (c.pr !== undefined && k.pr === c.pr),
    );
  const checks: string[] = [];
  // The PR is filled from the evidence: the model often leaves it out.
  const kept = answer.suspectedCommits
    .filter((c) => isIn(c, known))
    .map((c) => ({ ...c, pr: c.pr ?? known.find((k) => isIn(c, [k]))?.pr }));
  const dropped = answer.suspectedCommits.filter((c) => !isIn(c, known));
  if (dropped.length)
    checks.push(
      `Dropped suspected commits not in the evidence: ${dropped.map((c) => c.sha).join(', ')}.`,
    );
  let result: Answer = { ...answer, suspectedCommits: kept };
  if (answer.verdict === 'legit-change' && !kept.length) {
    checks.push(
      'Hard rule: legit-change without a commit from the evidence, changed to unknown.',
    );
    result = {
      ...result,
      verdict: 'unknown',
      confidence: 'low',
      testFix: undefined,
    };
  } else if (
    result.verdict === 'legit-change' &&
    result.confidence === 'high' &&
    !kept.some((c) => isIn(c, ev.matchedCommits))
  ) {
    checks.push(
      'Only commits cited by title or file, no matching diff line: confidence capped at medium.',
    );
    result = { ...result, confidence: 'medium' };
  }
  if (result.verdict !== 'legit-change') delete result.testFix;
  if (result.verdict !== 'bug') delete result.bugReport;
  return { answer: result, checks };
}

// ---------- Main ----------

async function main() {
  const input = JSON.parse(fs.readFileSync(CLUSTERS_PATH, 'utf-8')) as {
    release?: string;
    runId?: string;
    runDate?: string;
    appVersion?: string;
    changes: ChangesInput | null;
    clusters: ClusterInput[];
  };
  const rules = fs.readFileSync(nodePath.join(HERE, 'prompt.md'), 'utf-8');
  // Without $schema: the Claude CLI rejects the 2020-12 meta-schema reference.
  const { $schema: _meta, ...schemaBody } = JSON.parse(
    fs.readFileSync(nodePath.join(HERE, 'verdict.schema.json'), 'utf-8'),
  );
  const schema = JSON.stringify(schemaBody);
  const bucket = process.env.AWS_S3_BUCKET;
  const knownFlaky = bucket
    ? await fetchKnownFlaky(`https://${bucket}.s3.amazonaws.com`)
    : undefined;
  if (!knownFlaky)
    notes.push(
      'Flaky history not available (AWS_S3_BUCKET not set or not readable): known flaky tests go to the model.',
    );
  fs.mkdirSync(AI_DIR, { recursive: true });

  const verdicts: ClusterVerdict[] = [];
  const clusters = input.clusters.slice(0, MAX_CLUSTERS);
  for (const cluster of clusters) {
    const base = {
      fingerprint: cluster.fingerprint,
      taskRefs: cluster.taskRefs,
      tests: cluster.tests.map((t) => ({
        title: t.title,
        file: t.file,
        qaseId: t.qaseId,
      })),
    };
    const rule = preClassify(cluster, knownFlaky);
    if (rule) {
      verdicts.push({ ...base, ...rule, suspectedCommits: [], source: 'rule' });
      continue;
    }
    const ev = await collectEvidence(cluster, input.changes, {
      codeRef: CODE_REF,
      knownFlaky,
      runDate: input.runDate,
      appVersion: input.appVersion,
    });
    const known = ev.knownIssues.length
      ? { knownIssues: ev.knownIssues.map((i) => i.number) }
      : {};
    const prompt = fitPrompt(rules, cluster, input.changes, ev);
    const promptBytes = Buffer.byteLength(prompt);
    const sizeChecks =
      promptBytes > MAX_PROMPT_BYTES
        ? [
            `Prompt is ${(promptBytes / 1000).toFixed(1)} KB, over the ${MAX_PROMPT_BYTES / 1000} KB limit even after dropping detail.`,
          ]
        : [];
    if (sizeChecks.length)
      console.warn(`⚠ ${cluster.fingerprint}: ${sizeChecks[0]}`);
    fs.writeFileSync(
      nodePath.join(AI_DIR, `${cluster.fingerprint}.prompt.md`),
      prompt,
    );
    if (RUNNER === 'none') {
      verdicts.push({
        ...base,
        verdict: 'unknown',
        confidence: 'low',
        summary: 'Not classified: --runner none only writes the prompt.',
        evidence: [],
        suspectedCommits: [],
        source: 'none',
        ...known,
        promptBytes,
        checks: sizeChecks,
      });
      continue;
    }
    const result =
      RUNNER === 'claude' ? runClaude(prompt, schema) : runOpencode(prompt);
    fs.writeFileSync(
      nodePath.join(AI_DIR, `${cluster.fingerprint}.answer.txt`),
      result.raw,
    );
    try {
      if (result.error) throw new Error(result.error);
      const { answer, checks } = applyHardRule(validate(parseAnswer(result)), ev);
      verdicts.push({
        ...base,
        ...answer,
        source: 'ai',
        ...known,
        promptBytes,
        tokens: result.tokens,
        costUsd: result.costUsd,
        checks: [...sizeChecks, ...checks],
      });
    } catch (error) {
      verdicts.push({
        ...base,
        verdict: 'unknown',
        confidence: 'low',
        summary: `The AI answer could not be used: ${(error as Error).message}.`,
        evidence: [],
        suspectedCommits: [],
        source: 'error',
        ...known,
        promptBytes,
        tokens: result.tokens,
        checks: sizeChecks,
      });
    }
  }

  const output = {
    release: input.release,
    runId: input.runId,
    appVersion: input.appVersion,
    runner: RUNNER,
    model: RUNNER === 'none' ? undefined : MODEL,
    generatedAt: new Date().toISOString(),
    omittedClusters: Math.max(0, input.clusters.length - clusters.length),
    notes: [...new Set(notes)],
    verdicts,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2));
  for (const v of verdicts)
    console.log(
      `${v.fingerprint}  ${v.verdict.padEnd(12)} ${v.confidence.padEnd(6)} ${v.source.padEnd(5)}` +
        `${v.promptBytes ? ` ${(v.promptBytes / 1000).toFixed(1)} KB` : ''}` +
        `${v.tokens ? ` ${Math.round(v.tokens / 1000)}k tokens` : ''}` +
        `${v.costUsd ? ` $${v.costUsd.toFixed(3)}` : ''}  ${v.tests[0]?.title ?? ''}`,
    );
  if (output.notes.length) console.log(`Notes:\n- ${output.notes.join('\n- ')}`);
  console.log(
    `✔ ${OUT_PATH}: ${verdicts.length} verdict(s)${output.omittedClusters ? `, ${output.omittedClusters} cluster(s) left out` : ''}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
