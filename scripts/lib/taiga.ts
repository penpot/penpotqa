const MAX_ATTEMPTS = 4;
const DEFAULT_PUBLIC_URL = 'https://tree.taiga.io';

export interface TaigaItem {
  id: number;
  ref: number;
  subject: string;
}

export interface TaigaTask extends TaigaItem {
  version: number;
  description: string;
  tags: string[];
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
   * Creates a story.
   * @param subject - Story subject.
   * @param item - Optional description and tags.
   * @returns The new story.
   */
  async createStory(subject: string, item: NewItem = {}): Promise<TaigaItem> {
    return this.request('POST', '/api/v1/userstories', {
      project: this.projectId,
      subject,
      description: item.description ?? '',
      tags: item.tags ?? [],
    });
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
    const story = await this.createStory(subject, item);
    await this.linkStoryToEpic(epicId, story.id);
    return story;
  }

  /**
   * Adds a story to an epic. Taiga answers 400 when it is already there (a
   * re-run), which is fine.
   * @param epicId - Internal epic id.
   * @param storyId - Internal story id.
   */
  async linkStoryToEpic(epicId: number, storyId: number) {
    const res = await this.send(
      'POST',
      `/api/v1/epics/${epicId}/related_userstories`,
      { epic: epicId, user_story: storyId },
    );
    if (!res.ok && res.status !== 400)
      throw new Error(
        `Taiga: linking story ${storyId} to epic ${epicId} -> HTTP ${res.status} ${(await res.text()).slice(0, 300)}`,
      );
  }

  /**
   * Finds an epic by its ref.
   * @param ref - Epic ref, as in its URL.
   * @returns The internal epic id.
   */
  async epicIdByRef(ref: string | number): Promise<number> {
    const epic = await this.request(
      'GET',
      `/api/v1/epics/by_ref?ref=${encodeURIComponent(ref)}&project=${this.projectId}`,
    );
    return epic.id;
  }

  /**
   * Finds a task by its ref.
   * @param ref - Task ref, the number people see (#1234).
   * @returns The internal task id.
   */
  async taskIdByRef(ref: number): Promise<number> {
    return (await this.taskByRef(ref)).id;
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
   * Finds a project member by username.
   * @param username - Taiga username.
   * @returns The user id, or null if not in the project.
   */
  async userIdByUsername(username: string): Promise<number | null> {
    const users: { id: number; username: string }[] = await this.request(
      'GET',
      `/api/v1/users?project=${this.projectId}`,
    );
    return users.find((u) => u.username === username)?.id ?? null;
  }

  /**
   * Finds a task status by name, case ignored.
   * @param name - Status name, e.g. "Closed".
   * @returns The status id, or null if the project has none with that name.
   */
  async taskStatusIdByName(name: string): Promise<number | null> {
    const statuses: { id: number; name: string }[] = await this.request(
      'GET',
      `/api/v1/task-statuses?project=${this.projectId}`,
    );
    return (
      statuses.find((s) => (s.name ?? '').toLowerCase() === name.toLowerCase())
        ?.id ?? null
    );
  }

  /**
   * Reads the status of a task.
   * @param taskId - Internal task id.
   * @returns Whether it is closed and the status name, or null if it can't be
   * read (deleted task, API hiccup).
   */
  async taskStatus(
    taskId: number,
  ): Promise<{ isClosed: boolean; name: string } | null> {
    const res = await this.send('GET', `/api/v1/tasks/${taskId}`);
    if (!res.ok) return null;
    const info = (await res.json())?.status_extra_info;
    if (!info) return null;
    return { isClosed: !!info.is_closed, name: info.name ?? '' };
  }

  /**
   * Moves a task to a status with a comment, and assigns it if given.
   * @param taskId - Internal task id.
   * @param statusId - Status id, from taskStatusIdByName.
   * @param assigneeId - User id, or null to keep the assignee.
   * @param comment - Comment added with the change.
   */
  async closeTask(
    taskId: number,
    statusId: number,
    assigneeId: number | null,
    comment: string,
  ) {
    await this.updateItem('tasks', taskId, {
      status: statusId,
      comment,
      ...(assigneeId && { assigned_to: assigneeId }),
    });
  }

  /**
   * Reads a task by its ref, in one call.
   * @param ref - Task ref, the number people see (#1234).
   * @returns Its id, version, subject, description and tag names.
   */
  async taskByRef(ref: number): Promise<TaigaTask> {
    const t = await this.request(
      'GET',
      `/api/v1/tasks/by_ref?ref=${ref}&project=${this.projectId}`,
    );
    return {
      id: t.id,
      ref: t.ref,
      version: t.version,
      subject: t.subject,
      description: t.description ?? '',
      // Taiga lists tags as [name, color] pairs.
      tags: (t.tags ?? []).map((tag: string | [string, unknown]) =>
        Array.isArray(tag) ? tag[0] : tag,
      ),
    };
  }

  /**
   * Changes the description and tags of a task read with taskByRef, without
   * reading it again.
   * @param task - The task, with the version it was read at.
   * @param changes - New description and tag names.
   */
  async updateTask(
    task: Pick<TaigaTask, 'id' | 'version'>,
    changes: { description?: string; tags?: string[] },
  ) {
    await this.request('PATCH', `/api/v1/tasks/${task.id}`, {
      version: task.version,
      ...changes,
    });
  }

  /**
   * Adds a comment to a task.
   * @param taskId - Internal task id.
   * @param comment - Comment, in markdown.
   */
  async commentTask(taskId: number, comment: string) {
    await this.updateItem('tasks', taskId, { comment });
  }

  /**
   * Adds a comment to a story.
   * @param storyId - Internal story id.
   * @param comment - Comment, in markdown.
   */
  async commentStory(storyId: number, comment: string) {
    await this.updateItem('userstories', storyId, { comment });
  }

  /**
   * Checks that a story still exists (someone may have deleted it in Taiga).
   * @param storyId - Internal story id.
   * @returns Whether Taiga still has it.
   */
  async storyExists(storyId: number): Promise<boolean> {
    return (await this.send('GET', `/api/v1/userstories/${storyId}`)).ok;
  }

  /**
   * Deletes a story.
   * @param storyId - Internal story id.
   * @returns False if it was already gone or Taiga refused.
   */
  async deleteUserStory(storyId: number): Promise<boolean> {
    return (await this.send('DELETE', `/api/v1/userstories/${storyId}`)).ok;
  }

  /**
   * Patches a story or task. Taiga needs the current version, so it reads it
   * first.
   * @param kind - API collection: tasks or userstories.
   * @param id - Internal id.
   * @param changes - Fields to change; a comment goes in `comment`.
   */
  private async updateItem(
    kind: 'tasks' | 'userstories',
    id: number,
    changes: Record<string, unknown>,
  ) {
    const item = await this.request('GET', `/api/v1/${kind}/${id}`);
    await this.request('PATCH', `/api/v1/${kind}/${id}`, {
      version: item.version,
      ...changes,
    });
  }

  /**
   * Sends a request and parses the JSON answer; throws on an error status.
   * @param method - HTTP method.
   * @param apiPath - Path under the API host.
   * @param body - JSON body, if any.
   * @returns The parsed JSON body.
   */
  private async request(method: string, apiPath: string, body?: unknown) {
    const res = await this.send(method, apiPath, body);
    if (res.ok) return res.json();
    const text = await res.text();
    const detail = isHtml(text)
      ? 'HTML page instead of JSON: blocked before reaching Taiga, or TAIGA_URL is not the API host (https://api.taiga.io)'
      : text;
    throw new Error(
      `Taiga ${method} ${apiPath}: HTTP ${res.status} ${detail.slice(0, 300)}`,
    );
  }

  /**
   * Sends a request, retrying when Taiga throttles (429) or Cloudflare answers
   * with an HTML 403 page. Other errors come back as the response.
   * @param method - HTTP method.
   * @param apiPath - Path under the API host.
   * @param body - JSON body, if any.
   * @returns The response.
   */
  private async send(method: string, apiPath: string, body?: unknown) {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(this.base + apiPath, {
        method,
        headers: {
          'Content-Type': 'application/json',
          // api.taiga.io sits behind Cloudflare, which can block requests
          // without a User-Agent.
          'User-Agent': 'penpotqa-scripts/1.0 (+github-actions)',
          'x-disable-pagination': 'True',
          ...(this.token && { Authorization: `Bearer ${this.token}` }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const retry =
        res.status === 429 ||
        (res.status === 403 && isHtml(await res.clone().text()));
      if (!retry || attempt >= MAX_ATTEMPTS) return res;
      const wait = Number(res.headers.get('Retry-After')) * 1000 || attempt * 5000;
      console.log(`Taiga answered ${res.status}, retrying in ${wait} ms...`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

/**
 * Tells an HTML page (a Cloudflare block) from an API answer.
 * @param text - Response body.
 * @returns Whether it is an HTML page.
 */
function isHtml(text: string): boolean {
  return /^\s*(<!doctype|<html)/i.test(text);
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
