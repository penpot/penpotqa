#!/usr/bin/env npx tsx
/**
 * Creates the Taiga epic of a release and its recurring stories from
 * template.json. See .github/workflows/README.md.
 *
 * Usage:
 *   npx tsx scripts/release-epic/create-release-epic.ts --version 2.22 --dry-run
 *
 * Options:
 *   --version <x.y>   Release version, e.g. 2.22 (or VERSION env)
 *   --summary <path>  Markdown copy of the message, for the job summary
 *   --dry-run         Only read Taiga and print what would be created
 *
 * Environment:
 *   TAIGA_URL, TAIGA_USERNAME, TAIGA_PASSWORD, TAIGA_PROJECT
 *                           Taiga access
 *   TAIGA_PUBLIC_URL        Web host for links (default https://tree.taiga.io)
 *   MATTERMOST_WEBHOOK_URL  Incoming webhook; the summary isn't posted if empty
 *   MATTERMOST_CHANNEL      Channel to post to (optional)
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { postToMattermost } from '../lib/mattermost';
import { TaigaItem, taigaFromEnv, taigaUrl } from '../lib/taiga';

interface TemplateStory {
  subject: string;
  description?: string;
  match?: string;
}

interface Template {
  epic: { subject: string; description?: string; tags?: string[] };
  stories: TemplateStory[];
}

interface Options {
  version: string;
  summaryPath: string | null;
  dryRun: boolean;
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
  const version = valueOf('--version') ?? process.env.VERSION?.trim();
  if (!version || !/^\d+\.\d+$/.test(version))
    die('Pass the release version as major.minor, e.g. --version 2.22');
  return {
    version,
    summaryPath: valueOf('--summary'),
    dryRun: args.includes('--dry-run') || process.env.DRY_RUN === '1',
  };
}

/**
 * Reads template.json and fills in the version.
 * @param version - Release version.
 * @returns The template with {version} replaced.
 */
function loadTemplate(version: string): Template {
  const file = path.join(__dirname, 'template.json');
  const text = fs.readFileSync(file, 'utf-8').replaceAll('{version}', version);
  return JSON.parse(text) as Template;
}

/**
 * Says whether an existing story is the one a template entry stands for: same
 * subject (case and spaces ignored), or matching the entry's "match" pattern.
 * @param entry - Template story.
 * @param story - Existing story.
 * @returns True if they're the same story.
 */
function isSameStory(entry: TemplateStory, story: TaigaItem): boolean {
  const normalise = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  if (normalise(entry.subject) === normalise(story.subject)) return true;
  return !!entry.match && new RegExp(entry.match, 'i').test(story.subject.trim());
}

/**
 * Builds a Markdown link to a Taiga item.
 * @param kind - Item kind in the URL.
 * @param item - Taiga item.
 * @returns The link.
 */
function link(kind: 'epic' | 'us', item: TaigaItem): string {
  return `[#${item.ref} ${item.subject}](${taigaUrl(kind, item.ref)})`;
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
  const options = parseArgs();
  const template = loadTemplate(options.version);
  const taiga = await taigaFromEnv();
  if (!taiga) die('Set TAIGA_URL, TAIGA_USERNAME, TAIGA_PASSWORD and TAIGA_PROJECT');

  const lines: string[] = [];
  const prefix = options.dryRun ? 'Would create' : 'Created';
  let epic = await taiga.findEpic(template.epic.subject);
  let stories: TaigaItem[] = [];
  if (epic) {
    lines.push(`Epic ${link('epic', epic)} already exists.`);
    stories = await taiga.epicStories(epic.id);
  } else if (options.dryRun) {
    lines.push(`${prefix} epic **${template.epic.subject}**.`);
  } else {
    epic = await taiga.createEpic(template.epic.subject, template.epic);
    lines.push(`${prefix} epic ${link('epic', epic)}.`);
  }

  const created: string[] = [];
  const existing: string[] = [];
  for (const entry of template.stories) {
    const found = stories.find((s) => isSameStory(entry, s));
    if (found) {
      existing.push(`- ${link('us', found)}`);
      continue;
    }
    if (options.dryRun || !epic) {
      created.push(`- ${entry.subject}`);
      continue;
    }
    const story = await taiga.createStoryInEpic(epic.id, entry.subject, entry);
    created.push(`- ${link('us', story)}`);
  }

  if (created.length)
    lines.push('', `**${prefix} ${created.length} stories:**`, ...created);
  if (existing.length)
    lines.push('', `**Already there (${existing.length}):**`, ...existing);
  if (!created.length)
    lines.push('', 'Nothing to create: every template story exists.');

  const title = `**🗂️ ${template.epic.subject}${options.dryRun ? ' (dry run)' : ''}**`;
  const message = [title, '', ...lines].join('\n');
  console.log(`\n${message}\n`);
  if (options.summaryPath) writeFile(options.summaryPath, `${message}\n`);

  if (options.dryRun) return;
  if (!process.env.MATTERMOST_WEBHOOK_URL) {
    console.log('MATTERMOST_WEBHOOK_URL not set: summary not posted.');
    return;
  }
  await postToMattermost(message, 'Release epic');
}

main().catch((err) => die(err instanceof Error ? err.message : String(err)));
