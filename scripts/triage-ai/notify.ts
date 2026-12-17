#!/usr/bin/env npx tsx
/**
 * Tells the QA Triage channel that the AI analysis of a triage finished: one
 * short message, the verdicts themselves are on the Taiga tasks.
 *
 *   npx tsx scripts/triage-ai/notify.ts [--outcome success|failure] [--dry-run]
 *
 * Reads .triage/verdicts.json (counts per verdict), .triage/publish-result.json
 * (tasks publish.ts couldn't update) and .triage/state.json (the release
 * story). Needs MATTERMOST_WEBHOOK_URL, and MATTERMOST_CHANNEL to post outside
 * the webhook's own channel. --dry-run only prints the message.
 */
import * as fs from 'node:fs';
import { postToMattermost } from '../lib/mattermost';
import { taigaUrl } from '../lib/taiga';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Writes the message.
 * @param outcome - success, or anything else when the AI step failed.
 * @returns The message, in Mattermost markdown.
 */
function message(outcome: string): string {
  const verdicts = readJson('.triage/verdicts.json');
  const clusters = readJson('.triage/clusters.json');
  const storyRef = readJson('.triage/state.json')?.__release_story__?.taigaRef;
  const release = clusters?.release || verdicts?.release;
  const story = storyRef
    ? ` · [story #${storyRef}](${taigaUrl('us', storyRef)})`
    : '';
  const result = readJson('.triage/publish-result.json');
  // publish.ts fails the step when a single task fails: the rest got their verdict.
  const partial = result?.failed > 0 && result.failed < result.tasks;
  const failed = !verdicts || (outcome !== 'success' && !partial);
  const head = `:robot: **AI analysis ${failed ? 'failed' : 'finished'}**${release ? ` · release ${release}` : ''}${story}`;

  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const job = GITHUB_RUN_ID
    ? ` [See the job](${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}).`
    : '';
  if (failed)
    return `${head}\nIt didn't finish: some tasks may be in Taiga without the AI verdict.${job}`;

  const list: Array<{ verdict: string; knownIssues?: number[] }> = verdicts.verdicts;
  if (!list.length) return `${head}\nNo new clusters to classify.`;
  const counts = new Map<string, number>();
  for (const v of list) {
    const label =
      v.verdict === 'bug' && v.knownIssues?.length ? 'known-issue' : v.verdict;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const omitted = verdicts.omittedClusters
    ? ` · ${verdicts.omittedClusters} not classified (max_clusters)`
    : '';
  const notUpdated = partial
    ? `\n:warning: ${result.failed} of ${result.tasks} tasks couldn't be updated in Taiga.${job}`
    : '';
  return `${head}\n${list.length} cluster${list.length > 1 ? 's' : ''}: ${[...counts]
    .map(([k, n]) => `${n} ${k}`)
    .join(' · ')}${omitted}${notUpdated}`;
}

async function main() {
  const text = message(arg('outcome', 'success'));
  if (process.argv.includes('--dry-run')) {
    console.log(text);
    return;
  }
  await postToMattermost(text, 'AI triage');
  console.log('Posted to Mattermost.');
}

main().catch((e) => {
  // The notice is a nicety: never fail the job for it.
  console.error(`Mattermost notice not sent: ${(e as Error).message}`);
});
