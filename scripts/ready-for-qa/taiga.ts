import { ReadyIssue } from './types';

const STORY_TYPES: Record<string, string> = {
  feature: 'Features',
  enhancement: 'Enhancements',
};
const STORY_SUFFIX = 'Design test cases';
const TASK_TAG = 'from-ready-for-qa-digest';
const MAX_ATTEMPTS = 3;

interface TaigaItem {
  id: number;
  ref: number;
  subject: string;
}

export interface TaigaResult {
  taskRefs: Map<string, number>;
  created: number;
  warning: string | null;
}

/**
 * Small Taiga client with only the calls the digest needs.
 */
class Taiga {
  private token = '';
  private projectId = 0;

  constructor(private base: string) {}

  /**
   * Signs in and loads the project.
   * @param username - Taiga username.
   * @param password - Taiga password.
   * @param projectSlug - Project slug, the part after /project/ in the Taiga URL.
   */
  async login(username: string, password: string, projectSlug: string) {
    const auth = await this.request('POST', '/api/v1/auth', {
      type: 'normal',
      username,
      password,
    });
    this.token = auth.auth_token;
    const project = await this.request(
      'GET',
      `/api/v1/projects/by_slug?slug=${encodeURIComponent(projectSlug)}`,
    );
    this.projectId = project.id;
  }

  /**
   * Finds an epic by its exact subject.
   * @param subject - Epic subject, e.g. "Release 2.21".
   * @returns The epic, or null if there's none.
   */
  async findEpic(subject: string): Promise<TaigaItem | null> {
    const epics: TaigaItem[] = await this.request(
      'GET',
      `/api/v1/epics?project=${this.projectId}`,
    );
    return epics.find((e) => e.subject.trim() === subject) ?? null;
  }

  /**
   * Lists the stories of an epic.
   * @param epicId - Internal epic id.
   * @returns The stories.
   */
  async epicStories(epicId: number): Promise<TaigaItem[]> {
    return this.request(
      'GET',
      `/api/v1/userstories?project=${this.projectId}&epic=${epicId}`,
    );
  }

  /**
   * Lists the tasks of a story.
   * @param storyId - Internal story id.
   * @returns The tasks.
   */
  async storyTasks(storyId: number): Promise<TaigaItem[]> {
    return this.request(
      'GET',
      `/api/v1/tasks?project=${this.projectId}&user_story=${storyId}`,
    );
  }

  /**
   * Creates a story and adds it to an epic.
   * @param epicId - Internal epic id.
   * @param subject - Story subject.
   * @returns The new story.
   */
  async createStoryInEpic(epicId: number, subject: string): Promise<TaigaItem> {
    const story = await this.request('POST', '/api/v1/userstories', {
      project: this.projectId,
      subject,
      tags: [TASK_TAG],
    });
    await this.request('POST', `/api/v1/epics/${epicId}/related_userstories`, {
      epic: epicId,
      user_story: story.id,
    });
    return story;
  }

  /**
   * Creates a task in a story.
   * @param storyId - Internal story id.
   * @param subject - Task subject.
   * @param description - Task description in Markdown.
   * @returns The new task.
   */
  async createTask(
    storyId: number,
    subject: string,
    description: string,
  ): Promise<TaigaItem> {
    return this.request('POST', '/api/v1/tasks', {
      project: this.projectId,
      user_story: storyId,
      subject,
      description,
      tags: [TASK_TAG],
    });
  }

  /**
   * Sends a request, retrying when Taiga throttles (429) or Cloudflare answers
   * with an HTML 403 page.
   * @param method - HTTP method.
   * @param apiPath - Path under the API host.
   * @param body - JSON body, if any.
   * @returns The parsed JSON body.
   */
  private async request(method: string, apiPath: string, body?: unknown) {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(this.base + apiPath, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'penpotqa-ready-for-qa/1.0 (+github-actions)',
          'x-disable-pagination': 'True',
          ...(this.token && { Authorization: `Bearer ${this.token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.ok) return res.json();
      const text = await res.text();
      const isHtml = /^\s*(<!doctype|<html)/i.test(text);
      if (
        (res.status === 429 || (res.status === 403 && isHtml)) &&
        attempt < MAX_ATTEMPTS
      ) {
        await new Promise((r) => setTimeout(r, attempt * 5000));
        continue;
      }
      const detail = isHtml
        ? 'HTML page instead of JSON (blocked or wrong host)'
        : text;
      throw new Error(
        `Taiga ${method} ${apiPath}: HTTP ${res.status} ${detail.slice(0, 300)}`,
      );
    }
  }
}

/**
 * Turns a milestone into the release epic subject: "2.21.0" → "Release 2.21".
 * @param milestone - Milestone title.
 * @returns The epic subject, or null if the milestone isn't a version.
 */
export function releaseEpicSubject(milestone: string): string | null {
  const match = milestone.trim().match(/^v?(\d+)\.(\d+)/);
  return match ? `Release ${match[1]}.${match[2]}` : null;
}

/**
 * Reads the GitHub issue number at the end of a task subject ("… #12451").
 * @param subject - Task subject.
 * @returns The issue number, or null.
 */
function issueNumberOf(subject: string): number | null {
  const match = subject.match(/#(\d+)\s*$/);
  return match ? Number(match[1]) : null;
}

/**
 * Builds the description of a new task.
 * @param issue - GitHub issue.
 * @returns The description in Markdown.
 */
function taskDescription(issue: ReadyIssue): string {
  return [
    `GitHub: ${issue.url}`,
    `Type: ${issue.type}`,
    `Milestone: ${issue.milestone}`,
    `Ready for QA since: ${issue.readySince.slice(0, 10)}`,
    '',
    '_Created by the Ready for QA daily digest._',
  ].join('\n');
}

/**
 * Makes sure every issue has its task in the release epic: finds the epic for
 * the milestone, the Features/Enhancements story for each issue type (creating
 * the story if it's missing) and a task ending in "#<number>", and creates the
 * tasks that are missing. With dryRun it only reads and says what it would do.
 * @param issues - Public issues of the digest.
 * @param milestone - Milestone of the digest.
 * @param dryRun - Don't create anything.
 * @returns The task ref for each issue URL, how many tasks were created and a
 *   warning for the Mattermost post, if any.
 */
export async function syncTaigaTasks(
  issues: ReadyIssue[],
  milestone: string,
  dryRun: boolean,
): Promise<TaigaResult> {
  const result: TaigaResult = { taskRefs: new Map(), created: 0, warning: null };
  if (issues.length === 0) return result;
  const { TAIGA_URL, TAIGA_USERNAME, TAIGA_PASSWORD, TAIGA_PROJECT } = process.env;
  if (!TAIGA_URL || !TAIGA_USERNAME || !TAIGA_PASSWORD || !TAIGA_PROJECT) {
    console.log('Taiga: TAIGA_* not set, skipping.');
    return result;
  }
  const epicSubject = releaseEpicSubject(milestone);
  if (!epicSubject) {
    result.warning = `Taiga: milestone ${milestone} isn't a version, no tasks created.`;
    return result;
  }

  const taiga = new Taiga(TAIGA_URL);
  await taiga.login(TAIGA_USERNAME, TAIGA_PASSWORD, TAIGA_PROJECT);
  const epic = await taiga.findEpic(epicSubject);
  if (!epic) {
    result.warning = `Taiga: there's no "${epicSubject}" epic yet, no tasks created.`;
    return result;
  }

  const version = epicSubject.replace('Release ', '');
  const stories = await taiga.epicStories(epic.id);
  for (const [type, label] of Object.entries(STORY_TYPES)) {
    const ofType = issues.filter((i) => i.type.toLowerCase() === type);
    if (ofType.length === 0) continue;

    const prefix = `${label} ${version}:`.toLowerCase();
    let story = stories.find((s) => s.subject.toLowerCase().startsWith(prefix));
    const existing = new Map<number, number>();
    if (story) {
      for (const task of await taiga.storyTasks(story.id)) {
        const number = issueNumberOf(task.subject);
        if (number) existing.set(number, task.ref);
      }
    }

    for (const issue of ofType) {
      const ref = existing.get(issue.number);
      if (ref) {
        result.taskRefs.set(issue.url, ref);
        continue;
      }
      const subject = `${issue.title} #${issue.number}`;
      if (dryRun) {
        console.log(
          `Taiga (dry run): would create "${subject}" in ${label} ${version}`,
        );
        continue;
      }
      if (!story) {
        story = await taiga.createStoryInEpic(
          epic.id,
          `${label} ${version}: ${STORY_SUFFIX}`,
        );
        console.log(`Taiga: created story #${story.ref} ${story.subject}`);
      }
      const task = await taiga.createTask(story.id, subject, taskDescription(issue));
      console.log(`Taiga: created task #${task.ref} ${subject}`);
      result.taskRefs.set(issue.url, task.ref);
      result.created++;
    }
  }
  return result;
}
