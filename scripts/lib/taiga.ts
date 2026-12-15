const MAX_ATTEMPTS = 3;
const DEFAULT_PUBLIC_URL = 'https://tree.taiga.io';

export interface TaigaItem {
  id: number;
  ref: number;
  subject: string;
}

interface NewItem {
  description?: string;
  tags?: string[];
}

/**
 * Small Taiga client for the penpotqa scripts.
 */
export class Taiga {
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
   * Creates an epic.
   * @param subject - Epic subject.
   * @param item - Optional description and tags.
   * @returns The new epic.
   */
  async createEpic(subject: string, item: NewItem = {}): Promise<TaigaItem> {
    return this.request('POST', '/api/v1/epics', {
      project: this.projectId,
      subject,
      description: item.description ?? '',
      tags: item.tags ?? [],
    });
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
   * Creates a story and adds it to an epic.
   * @param epicId - Internal epic id.
   * @param subject - Story subject.
   * @param item - Optional description and tags.
   * @returns The new story.
   */
  async createStoryInEpic(
    epicId: number,
    subject: string,
    item: NewItem = {},
  ): Promise<TaigaItem> {
    const story = await this.request('POST', '/api/v1/userstories', {
      project: this.projectId,
      subject,
      description: item.description ?? '',
      tags: item.tags ?? [],
    });
    await this.request('POST', `/api/v1/epics/${epicId}/related_userstories`, {
      epic: epicId,
      user_story: story.id,
    });
    return story;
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
   * Creates a task in a story.
   * @param storyId - Internal story id.
   * @param subject - Task subject.
   * @param item - Optional description and tags.
   * @returns The new task.
   */
  async createTask(
    storyId: number,
    subject: string,
    item: NewItem = {},
  ): Promise<TaigaItem> {
    return this.request('POST', '/api/v1/tasks', {
      project: this.projectId,
      user_story: storyId,
      subject,
      description: item.description ?? '',
      tags: item.tags ?? [],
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
          'User-Agent': 'penpotqa-scripts/1.0 (+github-actions)',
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
 * Signs in with the TAIGA_* environment variables.
 * @returns The client, or null if a variable is missing.
 */
export async function taigaFromEnv(): Promise<Taiga | null> {
  const { TAIGA_URL, TAIGA_USERNAME, TAIGA_PASSWORD, TAIGA_PROJECT } = process.env;
  if (!TAIGA_URL || !TAIGA_USERNAME || !TAIGA_PASSWORD || !TAIGA_PROJECT)
    return null;
  const taiga = new Taiga(TAIGA_URL);
  await taiga.login(TAIGA_USERNAME, TAIGA_PASSWORD, TAIGA_PROJECT);
  return taiga;
}

/**
 * Builds the web URL of a Taiga item from TAIGA_PUBLIC_URL and TAIGA_PROJECT.
 * @param kind - Item kind in the URL: epic, us or task.
 * @param ref - Item ref.
 * @returns The URL.
 */
export function taigaUrl(kind: 'epic' | 'us' | 'task', ref: number): string {
  const base = process.env.TAIGA_PUBLIC_URL || DEFAULT_PUBLIC_URL;
  return `${base}/project/${process.env.TAIGA_PROJECT}/${kind}/${ref}`;
}
