#!/usr/bin/env npx tsx
/**
 * Daily "Ready for QA" digest to Mattermost. See .github/workflows/README.md.
 *
 * Usage:
 *   export GITHUB_TOKEN=ghp_xxxx   # classic PAT with the read:project scope
 *   npx tsx scripts/ready-for-qa/ready-for-qa.ts --dry-run --milestone 2.21.0
 *
 * Options:
 *   --milestone <title>   Milestone of the release to review (or MILESTONE env)
 *   --state <path>        JSON file with the previous run's list (read and written)
 *   --digest <path>       Markdown copy of the message, for the job summary
 *   --dry-run             Print the message; don't post it or write the state
 *
 * Environment:
 *   GITHUB_TOKEN            Token that can read the organization's Projects v2
 *   MILESTONE               Milestone, when --milestone isn't given
 *   MATTERMOST_WEBHOOK_URL  Incoming webhook; required unless --dry-run
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

const GH_ORG = 'penpot';
const GH_REPO = 'penpot/penpot';
const GH_PROJECT_NUMBER = 8;
const PROJECT_URL = `https://github.com/orgs/${GH_ORG}/projects/${GH_PROJECT_NUMBER}`;
const READY_STATUS = 'ready for qa';
const TYPES = ['feature', 'enhancement'];
const EXCLUDED_LABEL = 'no qa';
const MAX_ATTEMPTS = 4;
const PAGE_SIZE = 50;

interface Options {
  milestone: string;
  statePath: string | null;
  digestPath: string | null;
  dryRun: boolean;
}

interface ReadyIssue {
  number: number;
  repo: string;
  title: string;
  url: string;
  type: string;
  milestone: string;
  readySince: string;
  isNew: boolean;
}

interface State {
  milestone: string;
  urls: string[];
  updatedAt: string;
}

/**
 * Logs a fatal error and exits the process.
 * @param msg - Message to log.
 */
function die(msg: string): never {
  console.error(`ERROR: ${msg}`);
  process.exit(1);
}

/**
 * Reads the command-line options.
 * @returns The parsed options.
 */
function parseArgs(): Options {
  const args = process.argv.slice(2);
  const valueOf = (flag: string): string | null => {
    const i = args.indexOf(flag);
    if (i === -1) return null;
    const value = args[i + 1];
    if (!value || value.startsWith('--')) die(`${flag} needs a value`);
    return value.trim() || null;
  };
  const milestone = valueOf('--milestone') ?? process.env.MILESTONE?.trim();
  if (!milestone)
    die('No milestone: set READY_FOR_QA_MILESTONE or pass --milestone, e.g. 2.21.0');
  return {
    milestone,
    statePath: valueOf('--state'),
    digestPath: valueOf('--digest'),
    dryRun: args.includes('--dry-run') || process.env.DRY_RUN === '1',
  };
}

/**
 * Sends a request to the GitHub API with the token.
 * @param url - Full API URL.
 * @param init - Extra fetch options.
 * @returns The parsed JSON body.
 */
async function github(url: string, init: RequestInit = {}): Promise<any> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: {
        'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'penpotqa-ready-for-qa',
      },
    });
    if (res.ok) return res.json();
    if (res.status < 500 || attempt === MAX_ATTEMPTS) {
      const body = (await res.text()).slice(0, 300);
      die(`GitHub ${url}: HTTP ${res.status} ${body}`);
    }
    console.warn(`GitHub ${url}: HTTP ${res.status}, retrying (${attempt})…`);
    await new Promise((r) => setTimeout(r, attempt * 5000));
  }
}

const PROJECT_QUERY = `
query($org: String!, $number: Int!, $pageSize: Int!, $cursor: String) {
  organization(login: $org) {
    projectV2(number: $number) {
      items(first: $pageSize, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          fieldValueByName(name: "Status") {
            ... on ProjectV2ItemFieldSingleSelectValue { name updatedAt }
          }
          content {
            ... on Issue {
              number title url
              repository { nameWithOwner isPrivate }
              issueType { name }
              milestone { title }
              labels(first: 30) { nodes { name } }
            }
          }
        }
      }
    }
  }
}`;

/**
 * Reads every item of the project and keeps the issues that match the filter.
 * @param milestone - Milestone title the issues must have.
 * @returns The matching issues, not yet marked as new.
 */
async function fetchReadyIssues(milestone: string): Promise<ReadyIssue[]> {
  const ready: ReadyIssue[] = [];
  let cursor: string | null = null;
  let total = 0;
  for (;;) {
    const payload = await github('https://api.github.com/graphql', {
      method: 'POST',
      body: JSON.stringify({
        query: PROJECT_QUERY,
        variables: {
          org: GH_ORG,
          number: GH_PROJECT_NUMBER,
          pageSize: PAGE_SIZE,
          cursor,
        },
      }),
    });
    if (payload.errors) die(`GraphQL: ${JSON.stringify(payload.errors)}`);
    const project = payload.data.organization.projectV2;
    if (project == null)
      die(
        'GitHub returned projectV2=null: the token cannot see the project. ' +
          'Use a classic PAT with the read:project scope.',
      );
    for (const node of project.items.nodes) {
      total++;
      const issue = node.content;
      if (!issue?.number) continue;
      if (issue.repository.isPrivate !== false) continue;
      const status = node.fieldValueByName?.name ?? '';
      const type = issue.issueType?.name ?? '';
      const labels: string[] = issue.labels.nodes.map((l: any) => l.name);
      if (status.trim().toLowerCase() !== READY_STATUS) continue;
      if (!TYPES.includes(type.toLowerCase())) continue;
      if (issue.milestone?.title !== milestone) continue;
      if (labels.some((l) => l.trim().toLowerCase() === EXCLUDED_LABEL)) continue;
      ready.push({
        number: issue.number,
        repo: issue.repository.nameWithOwner,
        title: issue.title,
        url: issue.url,
        type,
        milestone,
        readySince: node.fieldValueByName.updatedAt,
        isNew: false,
      });
    }
    if (!project.items.pageInfo.hasNextPage) break;
    cursor = project.items.pageInfo.endCursor;
  }
  console.log(`Read ${total} project items, ${ready.length} match.`);
  return ready;
}

/**
 * Reads the previous run's list, if there is one.
 * @param statePath - Path of the state file.
 * @returns The previous state, or null.
 */
function readState(statePath: string | null): State | null {
  if (!statePath || !fs.existsSync(statePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(statePath, 'utf-8')) as State;
  } catch {
    console.warn(`Could not parse ${statePath}; treating every item as new.`);
    return null;
  }
}

/**
 * Says since when an issue is Ready for QA: the last time its Status changed.
 * @param since - ISO date of the last Status change.
 * @returns For example "Ready for QA since 3 Dec (8 days)".
 */
function readySinceText(since: string): string {
  const date = new Date(since);
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  const age = days === 0 ? 'today' : days === 1 ? '1 day' : `${days} days`;
  return `Ready for QA since ${day} (${age})`;
}

/**
 * Makes issue text safe to put in a Mattermost post: escapes Markdown and breaks
 * @-mentions such as @channel or @all with a zero-width space.
 * @param text - Text written by whoever opened the issue.
 * @returns The escaped text.
 */
function escapeText(text: string): string {
  return text.replace(/[\\`*_[\]()<>|~]/g, '\\$&').replace(/@/g, '@\u200b');
}

/**
 * Builds the Mattermost message.
 * @param milestone - Milestone of the list.
 * @param issues - Issues to list, already marked as new or not.
 * @returns The message in Mattermost markdown.
 */
function buildMessage(milestone: string, issues: ReadyIssue[]): string {
  const newCount = issues.filter((i) => i.isNew).length;
  const header =
    `**🏴‍☠️ Ready for QA – milestone ${milestone}** ` +
    `(${issues.length} total, ${newCount} new) · [project](${PROJECT_URL})`;
  if (issues.length === 0)
    return `${header}\n\nNothing Ready for QA for ${milestone} today.`;
  const lines = issues.map((i) => {
    const ref = i.repo === GH_REPO ? `#${i.number}` : `${i.repo}#${i.number}`;
    const mark = i.isNew ? ':new: ' : '';
    return `- ${mark}[${ref}](${i.url}) ${escapeText(i.title)} · ${i.type} · ${i.milestone} · ${readySinceText(i.readySince)}`;
  });
  return `${header}\n\n${lines.join('\n')}`;
}

/**
 * Posts the message to the Mattermost incoming webhook.
 * @param text - Message to post.
 */
async function postToMattermost(text: string): Promise<void> {
  const url = process.env.MATTERMOST_WEBHOOK_URL;
  if (!url) die('MATTERMOST_WEBHOOK_URL is not set (use --dry-run to only print)');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'Ready for QA',
      text,
    }),
  });
  if (!res.ok) die(`Mattermost: HTTP ${res.status} ${await res.text()}`);
}

/**
 * Writes a file, creating its folder if needed.
 * @param filePath - Path of the file.
 * @param content - Content to write.
 */
function writeFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

async function main(): Promise<void> {
  if (!process.env.GITHUB_TOKEN) die('GITHUB_TOKEN is not set');
  const options = parseArgs();

  const { milestone } = options;
  console.log(`Milestone: ${milestone}`);

  const issues = await fetchReadyIssues(milestone);
  const previous = readState(options.statePath);
  const seen = new Set(previous?.milestone === milestone ? previous.urls : []);
  for (const issue of issues) issue.isNew = !seen.has(issue.url);
  issues.sort(
    (a, b) =>
      Number(b.isNew) - Number(a.isNew) || a.readySince.localeCompare(b.readySince),
  );

  const message = buildMessage(milestone, issues);
  console.log(`\n${message}\n`);
  if (options.digestPath) writeFile(options.digestPath, `${message}\n`);

  if (options.dryRun) {
    console.log('Dry run: not posted, state not written.');
    return;
  }
  await postToMattermost(message);
  console.log('Posted to Mattermost.');
  if (options.statePath) {
    const state: State = {
      milestone,
      urls: issues.map((i) => i.url),
      updatedAt: new Date().toISOString(),
    };
    writeFile(options.statePath, `${JSON.stringify(state, null, 2)}\n`);
  }
}

main().catch((err) => die(err instanceof Error ? err.message : String(err)));
