#!/usr/bin/env npx tsx
/**
 * Puts the AI triage of each new cluster (Taiga #3036) at the top of its Taiga
 * tasks, above the error and the affected tests that triage.ts wrote, and tags
 * the task with the verdict.
 *
 *   npx tsx scripts/triage-ai/publish.ts \
 *     --verdicts .triage/verdicts.json [--out .triage/publish.md]
 *
 * - Tags: one `ai:<verdict>` per block on the task (ai:bug, ai:known-issue,
 *   ai:legit-change, ai:flaky, ai:env, ai:unknown), replacing any earlier
 *   `ai:*` tag, plus `needs-human` when a verdict is unknown or low confidence.
 * - One block per cluster: a task shared by several clusters (group_by file or
 *   folder) gets one each. Re-running replaces a cluster's block and keeps the
 *   ones earlier runs wrote for other clusters.
 * - DRY_RUN=1, or no TAIGA_* variables: no Taiga calls, the blocks only go to
 *   --out.
 *
 * Writes --out (markdown, every block with its task refs) for the job summary,
 * and publish-result.json next to it (tasks updated and failed) for the
 * Mattermost notice, which is notify.ts.
 */
import * as fs from 'node:fs';
import * as nodePath from 'node:path';
import { Taiga, taigaFromEnv, taigaUrl } from '../lib/taiga';

const HEADING = '### AI triage';
const CLUSTER_MARK = /· cluster `([0-9a-f]+)`/;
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
 * Builds the tag list from the blocks on the task, read from their heading:
 * the earlier `ai:*` tags go, one per verdict comes in. `needs-human` is added
 * when needed and never removed (a person may have set it).
 * @param current - Tags on the task now.
 * @param blocks - The blocks the task ends up with.
 * @returns The new tag list.
 */
function nextTags(current: string[], blocks: string[]): string[] {
  const tags = current.filter((t) => !t.startsWith('ai:'));
  for (const block of blocks) {
    const heading = block.split('\n')[0];
    const label = heading.match(/\*\*([\w-]+)\*\*/)?.[1];
    if (label) tags.push(`ai:${label}`);
    if (heading.includes('needs a human')) tags.push('needs-human');
  }
  return [...new Set(tags)];
}

function commitRef(c: { sha: string; pr?: number }, enterprise: boolean): string {
  // Enterprise clusters may cite penpot-nitrate commits, and the verdict does
  // not say which repo: no link rather than a wrong one.
  if (enterprise) return `\`${c.sha}\`${c.pr ? ` (PR #${c.pr})` : ''}`;
  return `[\`${c.sha.slice(0, 10)}\`](${PENPOT}/commit/${c.sha})${c.pr ? ` ([#${c.pr}](${PENPOT}/pull/${c.pr}))` : ''}`;
}

/**
 * Links the Penpot commits, PRs and issues a text names. A sha or `#N` is
 * linked only when it is one of the suspected commits, which the hard rule
 * already checked against the Penpot evidence: the text can also cite
 * penpotqa (the test's history, `penpotqa #N`), and no link beats a wrong one.
 * `penpot#N` is always an issue of penpot/penpot.
 * @param text - Summary or evidence line from the model.
 * @param known - The commits that may be linked: the suspected ones, or none
 *   in enterprise clusters, where a sha or PR may be penpot-nitrate's.
 * @returns The text, in markdown.
 */
function linkChanges(
  text: string,
  known: Array<{ sha: string; pr?: number }>,
): string {
  return text.replace(
    /penpotqa\s*#\d+|(?:penpot\/)?penpot#(\d+)|(?<![\w/[`])#(\d{3,6})\b|`?\b([0-9a-f]{7,40})\b`?/g,
    (match, issue?: string, pr?: string, sha?: string) => {
      if (issue) return `[penpot#${issue}](${PENPOT}/issues/${issue})`;
      if (pr && known.some((c) => c.pr === Number(pr)))
        return `[#${pr}](${PENPOT}/pull/${pr})`;
      const commit =
        sha && known.find((c) => c.sha.startsWith(sha) || sha.startsWith(c.sha));
      if (commit) return `[\`${sha.slice(0, 10)}\`](${PENPOT}/commit/${commit.sha})`;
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
  const linkable = enterprise ? [] : (v.suspectedCommits ?? []);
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
  lines.push(linkChanges(v.summary, linkable), '');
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
      ...evidence.map((e) => `- ${linkChanges(e, linkable)}`),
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
    `_${by}${run} · ${(meta.generatedAt ?? '').slice(0, 10)} · cluster \`${v.fingerprint}\`. It can be wrong: check before acting._`,
  );
  return lines.join('\n');
}

/**
 * Puts this run's blocks at the top of a description. Earlier blocks of the
 * same clusters go; those of other clusters stay below the new ones. A block
 * without a cluster mark is from before blocks were per cluster, and goes.
 * @param description - Description now.
 * @param fresh - This run's block per cluster fingerprint.
 * @returns The new description and the blocks it has.
 */
function withBlocks(
  description: string,
  fresh: Map<string, string>,
): { description: string; blocks: string[] } {
  const kept: string[] = [];
  let rest = description;
  while (rest.startsWith(HEADING)) {
    const end = rest.indexOf(SEPARATOR);
    const block = end === -1 ? rest : rest.slice(0, end);
    rest = end === -1 ? '' : rest.slice(end + SEPARATOR.length);
    const fingerprint = block.match(CLUSTER_MARK)?.[1];
    if (fingerprint && !fresh.has(fingerprint)) kept.push(block);
  }
  const blocks = [...fresh.values(), ...kept];
  return { description: [...blocks, rest].filter(Boolean).join(SEPARATOR), blocks };
}

async function publish(taiga: Taiga, ref: number, fresh: Map<string, string>) {
  const task = await taiga.taskByRef(ref);
  const { description, blocks } = withBlocks(task.description, fresh);
  const tags = nextTags(task.tags, blocks);
  await taiga.updateTask(task, { description, tags });
  console.log(`#${ref}: ${tags.filter((t) => t.startsWith('ai:')).join(', ')}`);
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
  const byTask = new Map<number, Map<string, string>>();
  for (const v of verdicts) {
    const block = triageBlock(v, meta);
    const refs = v.taskRefs.length
      ? v.taskRefs.map((r) => `[#${r}](${taigaUrl('task', r)})`).join(', ')
      : '_no task_';
    md.push(`#### ${v.tests[0]?.title ?? v.fingerprint} → ${refs}`, '', block, '');
    for (const ref of v.taskRefs) {
      const blocks = byTask.get(ref) ?? new Map<string, string>();
      blocks.set(v.fingerprint, block);
      byTask.set(ref, blocks);
    }
  }
  fs.mkdirSync(nodePath.dirname(out), { recursive: true });
  fs.writeFileSync(out, md.join('\n'));

  let failed = 0;
  if (taiga) {
    for (const [ref, blocks] of byTask) {
      try {
        await publish(taiga, ref, blocks);
      } catch (e) {
        // One task that can't be updated must not stop the rest.
        failed++;
        console.error(`#${ref}: ${(e as Error).message}`);
      }
    }
    fs.writeFileSync(
      nodePath.join(nodePath.dirname(out), 'publish-result.json'),
      JSON.stringify({ tasks: byTask.size, failed }),
    );
  }
  console.log(
    `✔ ${out}: ${verdicts.length} verdict(s)${taiga ? `, ${failed} of ${byTask.size} task(s) failed in Taiga` : ', Taiga untouched'}`,
  );
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
