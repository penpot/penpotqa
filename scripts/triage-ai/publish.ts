#!/usr/bin/env npx tsx
/**
 * Puts the AI triage of each new cluster (Taiga #3036) at the top of its Taiga
 * tasks, above the error and the affected tests that triage.ts wrote, and tags
 * the task with the verdict.
 *
 *   npx tsx scripts/triage-ai/publish.ts \
 *     --verdicts .triage/verdicts.json [--out .triage/publish.md]
 *
 * - Tags: one `ai:<verdict>` (ai:bug, ai:known-issue, ai:legit-change,
 *   ai:flaky, ai:env, ai:unknown), replacing any earlier `ai:*` tag, plus
 *   `needs-human` when the verdict is unknown or its confidence is low.
 * - Re-running replaces the block it wrote before, so the task never gets two.
 * - DRY_RUN=1, or no TAIGA_* variables: no Taiga calls, the blocks only go to
 *   --out.
 *
 * Writes --out (markdown, every block with its task refs) for the job summary.
 * The Mattermost notice is notify.ts.
 */
import * as fs from 'node:fs';
import * as nodePath from 'node:path';
import { Taiga, taigaFromEnv, taigaUrl } from '../lib/taiga';

const HEADING = '### AI triage';
const SEPARATOR = '\n\n---\n\n';
const PENPOT = 'https://github.com/penpot/penpot';
const ACTIONS = 'https://github.com/penpot/penpotqa/actions/runs';

type Verdict = 'legit-change' | 'bug' | 'flaky' | 'env' | 'unknown';

interface PublishedVerdict {
  fingerprint: string;
  taskRefs: number[];
  tests: Array<{ title: string; file: string; qaseId?: string }>;
  verdict: Verdict;
  confidence: 'high' | 'medium' | 'low';
  summary: string;
  evidence: string[];
  suspectedCommits?: Array<{ sha: string; pr?: number; why: string }>;
  testFix?: string;
  bugReport?: { title: string; steps: string[]; expected: string; actual: string };
  knownIssues?: number[];
  source: 'rule' | 'ai' | 'none' | 'error';
  checks?: string[];
}

interface VerdictsFile {
  runId?: string;
  model?: string;
  generatedAt?: string;
  verdicts: PublishedVerdict[];
}

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

/**
 * Picks the tag for a verdict: a bug QA already reported is a known issue.
 * @param v - The verdict.
 * @returns The `ai:*` tag.
 */
function verdictTag(v: PublishedVerdict): string {
  if (v.verdict === 'bug' && v.knownIssues?.length) return 'ai:known-issue';
  return `ai:${v.verdict}`;
}

/**
 * Tells whether someone has to look at it before acting.
 * @param v - The verdict.
 * @returns True for unknown or low confidence.
 */
function needsHuman(v: PublishedVerdict): boolean {
  return v.verdict === 'unknown' || v.confidence === 'low';
}

/**
 * Builds the tag list: the earlier `ai:*` tags go, the new one comes in.
 * `needs-human` is added when needed and never removed (a person may have set it).
 * @param current - Tags on the task now.
 * @param v - The verdict.
 * @returns The new tag list.
 */
function nextTags(current: string[], v: PublishedVerdict): string[] {
  const tags = current.filter((t) => !t.startsWith('ai:'));
  tags.push(verdictTag(v));
  if (needsHuman(v) && !tags.includes('needs-human')) tags.push('needs-human');
  return tags;
}

function commitRef(c: { sha: string; pr?: number }, enterprise: boolean): string {
  // Enterprise clusters may cite penpot-nitrate commits, and the verdict does
  // not say which repo: no link rather than a wrong one.
  if (enterprise) return `\`${c.sha}\`${c.pr ? ` (PR #${c.pr})` : ''}`;
  return `[\`${c.sha.slice(0, 10)}\`](${PENPOT}/commit/${c.sha})${c.pr ? ` ([#${c.pr}](${PENPOT}/pull/${c.pr}))` : ''}`;
}

/**
 * Links the Penpot commits, PRs and issues a text names. In enterprise
 * clusters only `penpot#N` is linked: a sha or PR number may be penpot-nitrate's.
 * @param text - Summary or evidence line from the model.
 * @param enterprise - Whether the cluster is from tests/enterprise.
 * @returns The text, in markdown.
 */
function linkChanges(text: string, enterprise: boolean): string {
  return text.replace(
    /penpot#(\d+)|(?<![\w/[`])#(\d{3,6})\b|`?\b([0-9a-f]{7,40})\b`?/g,
    (match, issue?: string, pr?: string, sha?: string) => {
      if (issue) return `[penpot#${issue}](${PENPOT}/issues/${issue})`;
      if (enterprise) return match;
      if (pr) return `[#${pr}](${PENPOT}/pull/${pr})`;
      // A sha has letters and digits; plain words or numbers stay as they are.
      if (sha && /\d/.test(sha) && /[a-f]/.test(sha))
        return `[\`${sha.slice(0, 10)}\`](${PENPOT}/commit/${sha})`;
      return match;
    },
  );
}

/**
 * Drops the evidence that only repeats what the block already shows: a fact
 * naming a suspected commit (its sha or PR) or an issue already reported.
 * @param v - The verdict.
 * @returns The facts left.
 */
function newFacts(v: PublishedVerdict): string[] {
  const shown = [
    ...(v.suspectedCommits ?? []).flatMap((c) => [
      c.sha.slice(0, 7),
      ...(c.pr ? [`#${c.pr}`] : []),
    ]),
    ...(v.knownIssues ?? []).map((n) => `#${n}`),
  ];
  return v.evidence.filter((e) => !shown.some((s) => e.includes(s)));
}

/**
 * Writes the block that goes at the top of the task.
 * @param v - The verdict.
 * @param meta - Run id, model and date, for the footer.
 * @returns The block, in markdown.
 */
function triageBlock(
  v: PublishedVerdict,
  meta: Omit<VerdictsFile, 'verdicts'>,
): string {
  const enterprise = v.tests.some((t) => t.file.startsWith('enterprise/'));
  const label = verdictTag(v).slice(3);
  const lines = [
    `${HEADING}: **${label}** · ${v.confidence} confidence${needsHuman(v) ? ' · needs a human' : ''}`,
    '',
  ];
  if (v.knownIssues?.length)
    lines.push(
      `**Already reported:** ${v.knownIssues.map((n) => `[penpot#${n}](${PENPOT}/issues/${n})`).join(', ')}`,
      '',
    );
  lines.push(linkChanges(v.summary, enterprise), '');
  if (v.suspectedCommits?.length)
    lines.push(
      '**Changes:**',
      ...v.suspectedCommits.map((c) => `- ${commitRef(c, enterprise)}: ${c.why}`),
      '',
    );
  const evidence = newFacts(v).slice(0, 3);
  if (evidence.length)
    lines.push(
      '**Evidence:**',
      ...evidence.map((e) => `- ${linkChanges(e, enterprise)}`),
      '',
    );
  if (v.testFix) lines.push(`**Test fix:** ${v.testFix}`, '');
  if (v.bugReport)
    lines.push(
      `**Bug report draft:** ${v.bugReport.title}`,
      '',
      ...v.bugReport.steps.map((s, i) => `${i + 1}. ${s}`),
      '',
      `- Expected: ${v.bugReport.expected}`,
      `- Actual: ${v.bugReport.actual}`,
      '',
    );
  if (v.checks?.length) lines.push(`**Checks:** ${v.checks.join(' ')}`, '');
  const by =
    v.source === 'rule'
      ? 'rule, no AI'
      : v.source === 'ai'
        ? (meta.model ?? 'AI')
        : `not classified (${v.source})`;
  const run = meta.runId ? ` · [run ${meta.runId}](${ACTIONS}/${meta.runId})` : '';
  lines.push(
    `_${by}${run} · ${(meta.generatedAt ?? '').slice(0, 10)}. It can be wrong: check before acting._`,
  );
  return lines.join('\n');
}

/**
 * Puts the block at the top of a description, replacing the one from an
 * earlier run.
 * @param description - Description now.
 * @param block - New block.
 * @returns The new description.
 */
function withBlock(description: string, block: string): string {
  let rest = description;
  if (rest.startsWith(HEADING)) {
    const end = rest.indexOf(SEPARATOR);
    rest = end === -1 ? '' : rest.slice(end + SEPARATOR.length);
  }
  return block + SEPARATOR + rest;
}

async function publish(taiga: Taiga, v: PublishedVerdict, block: string) {
  for (const ref of v.taskRefs) {
    const id = await taiga.taskIdByRef(ref);
    const task = await taiga.task(id);
    await taiga.updateTask(id, {
      description: withBlock(task.description, block),
      tags: nextTags(task.tags, v),
    });
    console.log(`#${ref}: ${verdictTag(v)}`);
  }
}

async function main() {
  const file: VerdictsFile = JSON.parse(
    fs.readFileSync(arg('verdicts', '.triage/verdicts.json'), 'utf8'),
  );
  const out = arg('out', '.triage/publish.md');
  const dryRun = process.env.DRY_RUN === '1';
  const taiga = dryRun ? null : await taigaFromEnv();
  if (!dryRun && !taiga)
    console.warn('No TAIGA_* variables: nothing is written to Taiga.');

  const { verdicts, ...meta } = file;
  const md: string[] = [];
  let failed = 0;
  for (const v of verdicts) {
    const block = triageBlock(v, meta);
    const refs = v.taskRefs.length
      ? v.taskRefs.map((r) => `[#${r}](${taigaUrl('task', r)})`).join(', ')
      : '_no task_';
    md.push(`#### ${v.tests[0]?.title ?? v.fingerprint} → ${refs}`, '', block, '');
    if (!taiga || !v.taskRefs.length) continue;
    try {
      await publish(taiga, v, block);
    } catch (e) {
      // One task that can't be updated must not stop the rest.
      failed++;
      console.error(`Cluster ${v.fingerprint}: ${(e as Error).message}`);
    }
  }
  fs.mkdirSync(nodePath.dirname(out), { recursive: true });
  fs.writeFileSync(out, md.join('\n'));
  console.log(
    `✔ ${out}: ${verdicts.length} verdict(s)${taiga ? `, ${failed} failed in Taiga` : ', Taiga untouched'}`,
  );
  if (failed) process.exitCode = 1;
}

main();
