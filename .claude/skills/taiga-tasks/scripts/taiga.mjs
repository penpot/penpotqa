#!/usr/bin/env node
// Small Taiga CLI for the taiga-tasks skill. Reads TAIGA_* from .env (or the
// shell). No dependencies; runs on the repo's Node version (.nvmrc).
//
//   node taiga.mjs check                      project, task statuses, members, tags
//   node taiga.mjs search <text>              epics, stories and tasks matching the text
//   node taiga.mjs story <ref>                one story, its description and tasks
//   node taiga.mjs task <ref>                 one task, its story and description
//   node taiga.mjs create-epic <file.json>    {subject, description?, tags?}
//   node taiga.mjs create-story <file.json>   {subject, description?, tags?, epic?,
//                                              assignee?, status?}
//   node taiga.mjs create-tasks <file.json>   {story: <ref>, tasks: [{subject,
//                                              description?, tags?, assignee?, status?,
//                                              blocked?}]}
//   node taiga.mjs update-task <file.json>    {ref, subject?, description?, tags?,
//                                              status?, story?, comment?, blocked?}
//   node taiga.mjs update-story <file.json>   {ref, subject?, description?, tags?,
//                                              status?, comment?, epic?, blocked?}
//                                              only the given fields change
//
// "blocked" is the reason (blocked note): a string blocks the item, false
// unblocks it.
//
// Read commands never write. Create commands print the created refs and links.
// Everything created gets the DEFAULT_TAG on top of the file's own tags;
// updates never touch tags unless given.

// Taiga's blocked flag and its note, from the "blocked" input field.
const blockedFields = (blocked, where) => {
  if (blocked === false) return { is_blocked: false, blocked_note: '' };
  if (typeof blocked === 'string' && blocked.trim())
    return { is_blocked: true, blocked_note: blocked };
  throw new Error(`${where}: "blocked" must be a non-empty reason or false`);
};
const printBlocked = (item) => {
  if (item.is_blocked) console.log(`Blocked: ${item.blocked_note || '(no note)'}`);
};
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

const env = (k) => {
  const v = process.env[k];
  if (!v) {
    console.error(`Missing ${k}. Add it to .env (see .env.example).`);
    process.exit(2);
  }
  return v;
};

const BASE = env('TAIGA_URL').replace(/\/$/, '');
const SLUG = env('TAIGA_PROJECT');
// Links use the web host, not the API host (api.taiga.io -> tree.taiga.io).
const WEB = (
  process.env.TAIGA_PUBLIC_URL ||
  (BASE.includes('api.taiga.io') ? 'https://tree.taiga.io' : BASE)
).replace(/\/$/, '');

let token = '';

async function request(method, path, body, auth = true) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        // api.taiga.io is behind Cloudflare, which can 403 UA-less requests.
        'User-Agent': 'qa-taiga-tasks/1.0',
        ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (r.status === 429 && attempt < 3) {
      const wait =
        Number(r.headers.get('Retry-After')) * 1000 || 2000 * (attempt + 1);
      await new Promise((res) => setTimeout(res, wait));
      continue;
    }
    if (!r.ok) {
      let text = await r.text();
      if (/^\s*<(!doctype|html)/i.test(text))
        text = '[HTML page instead of JSON: blocked at the edge or wrong TAIGA_URL]';
      throw new Error(`${method} ${path} -> ${r.status} ${text.slice(0, 400)}`);
    }
    return r.status === 204 ? null : r.json();
  }
}
const get = (p) => request('GET', p);
const post = (p, b) => request('POST', p, b);

async function login() {
  const r = await request(
    'POST',
    '/api/v1/auth',
    {
      type: 'normal',
      username: env('TAIGA_USERNAME'),
      password: env('TAIGA_PASSWORD'),
    },
    false,
  );
  token = r.auth_token;
  return get(`/api/v1/projects/by_slug?slug=${encodeURIComponent(SLUG)}`);
}

// Marks what this skill created, so it can be filtered in Taiga.
const DEFAULT_TAG = 'created-from-claude';
const withDefaultTag = (tags = []) => [...new Set([...tags, DEFAULT_TAG])];

const epicLink = (ref) => `${WEB}/project/${SLUG}/epic/${ref}`;
const storyLink = (ref) => `${WEB}/project/${SLUG}/us/${ref}`;
const taskLink = (ref) => `${WEB}/project/${SLUG}/task/${ref}`;
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));

async function storyByRef(project, ref) {
  return get(`/api/v1/userstories/by_ref?ref=${ref}&project=${project.id}`);
}

const commands = {
  async 'check'(project) {
    console.log(`Project: ${project.name} (${SLUG}, id ${project.id})`);
    console.log(`Web: ${WEB}/project/${SLUG}`);
    const names = (list) =>
      list.map((s) => s.name + (s.is_closed ? ' [closed]' : '')).join(', ') ||
      '(none)';
    for (const [label, kind] of [
      ['Epic', 'epic'],
      ['Story', 'userstory'],
      ['Task', 'task'],
    ]) {
      const statuses = await get(`/api/v1/${kind}-statuses?project=${project.id}`);
      const attrs = await get(
        `/api/v1/${kind}-custom-attributes?project=${project.id}`,
      );
      console.log(`${label} statuses: ${names(statuses)}`);
      console.log(
        `${label} custom fields: ${
          attrs.map((a) => `${a.name} (${a.type})`).join(', ') || '(none)'
        }`,
      );
    }
    console.log(
      `Members: ${project.members.map((m) => `${m.username} (${m.full_name})`).join(', ')}`,
    );
    // tags_colors is {name: color} on current Taiga, [[name, color]] on older ones.
    const tc = project.tags_colors ?? {};
    const tags = Array.isArray(tc) ? tc.map((t) => t[0]) : Object.keys(tc);
    console.log(`Tags: ${tags.join(', ') || '(none)'}`);
  },

  async 'search'(project, ...words) {
    const text = words.join(' ');
    if (!text) throw new Error('Usage: search <text>');
    const r = await get(
      `/api/v1/search?project=${project.id}&text=${encodeURIComponent(text)}`,
    );
    for (const e of r.epics ?? [])
      console.log(
        `EPIC #${e.ref}\t${e.status_extra_info?.name ?? ''}\t${e.subject}\t${epicLink(e.ref)}`,
      );
    for (const s of r.userstories ?? [])
      console.log(
        `US   #${s.ref}\t${s.status_extra_info?.name ?? ''}\t${s.subject}\t${storyLink(s.ref)}`,
      );
    for (const t of r.tasks ?? [])
      console.log(
        `TASK #${t.ref}\t${t.status_extra_info?.name ?? ''}\t${t.subject}\t${taskLink(t.ref)}`,
      );
    if (!r.epics?.length && !r.userstories?.length && !r.tasks?.length)
      console.log('No matches.');
  },

  async 'story'(project, ref) {
    if (!ref) throw new Error('Usage: story <ref>');
    const s = await storyByRef(project, ref);
    console.log(`US #${s.ref} [${s.status_extra_info?.name}] ${s.subject}`);
    console.log(`Assignee: ${s.assigned_to_extra_info?.username ?? '-'}`);
    console.log(`Tags: ${(s.tags ?? []).map((t) => t[0] ?? t).join(', ')}`);
    printBlocked(s);
    console.log(storyLink(s.ref));
    if (s.description) console.log(`\n${s.description}\n`);
    const tasks = await get(
      `/api/v1/tasks?project=${project.id}&user_story=${s.id}`,
    );
    for (const t of tasks)
      console.log(
        `  TASK #${t.ref}\t${t.status_extra_info?.name ?? ''}\t${t.assigned_to_extra_info?.username ?? '-'}\t${t.subject}`,
      );
    if (!tasks.length) console.log('  (no tasks)');
  },

  async 'task'(project, ref) {
    if (!ref) throw new Error('Usage: task <ref>');
    const t = await get(`/api/v1/tasks/by_ref?ref=${ref}&project=${project.id}`);
    console.log(`TASK #${t.ref} [${t.status_extra_info?.name}] ${t.subject}`);
    console.log(`Assignee: ${t.assigned_to_extra_info?.username ?? '-'}`);
    console.log(`Tags: ${(t.tags ?? []).map((x) => x[0] ?? x).join(', ')}`);
    printBlocked(t);
    if (t.user_story_extra_info)
      console.log(
        `Story: US #${t.user_story_extra_info.ref} ${t.user_story_extra_info.subject}`,
      );
    console.log(taskLink(t.ref));
    if (t.description) console.log(`\n${t.description}`);
  },

  async 'create-epic'(project, file) {
    const { subject, description = '', tags } = readJson(file);
    if (!subject) throw new Error('create-epic: "subject" is required');
    const e = await post('/api/v1/epics', {
      project: project.id,
      subject,
      description,
      tags: withDefaultTag(tags),
    });
    console.log(`Created EPIC #${e.ref} ${subject}\n${epicLink(e.ref)}`);
  },

  async 'create-story'(project, file) {
    const {
      subject,
      description = '',
      tags,
      epic,
      assignee,
      status,
    } = readJson(file);
    if (!subject) throw new Error('create-story: "subject" is required');
    const body = {
      project: project.id,
      subject,
      description,
      tags: withDefaultTag(tags),
    };
    if (assignee) {
      const member = project.members.find((m) => m.username === assignee);
      if (!member)
        throw new Error(`create-story: "${assignee}" is not a project member`);
      body.assigned_to = member.id;
    }
    if (status) {
      const statuses = await get(`/api/v1/userstory-statuses?project=${project.id}`);
      const st = statuses.find((x) => x.name.toLowerCase() === status.toLowerCase());
      if (!st) throw new Error(`create-story: no story status named "${status}"`);
      body.status = st.id;
    }
    const s = await post('/api/v1/userstories', body);
    console.log(`Created US #${s.ref} ${subject}\n${storyLink(s.ref)}`);
    if (epic) await linkToEpic(project, s, epic);
  },

  async 'create-tasks'(project, file) {
    const { story, tasks } = readJson(file);
    if (!story || !Array.isArray(tasks) || !tasks.length)
      throw new Error(
        'create-tasks: needs "story" (ref) and a non-empty "tasks" array',
      );
    const s = await storyByRef(project, story);
    const statuses = await get(`/api/v1/task-statuses?project=${project.id}`);
    const users = new Map(project.members.map((m) => [m.username, m.id]));

    // Resolve every name before creating anything, so a typo creates nothing.
    const bodies = tasks.map((t, i) => {
      if (!t.subject) throw new Error(`tasks[${i}]: "subject" is required`);
      const body = {
        project: project.id,
        user_story: s.id,
        subject: t.subject,
        description: t.description ?? '',
        tags: withDefaultTag(t.tags),
      };
      if (t.assignee) {
        if (!users.has(t.assignee))
          throw new Error(`tasks[${i}]: "${t.assignee}" is not a project member`);
        body.assigned_to = users.get(t.assignee);
      }
      if (t.status) {
        const st = statuses.find(
          (x) => x.name.toLowerCase() === t.status.toLowerCase(),
        );
        if (!st) throw new Error(`tasks[${i}]: no task status named "${t.status}"`);
        body.status = st.id;
      }
      if (t.blocked !== undefined)
        Object.assign(body, blockedFields(t.blocked, `tasks[${i}]`));
      return body;
    });

    console.log(`Story US #${s.ref} ${s.subject}`);
    for (const body of bodies) {
      const t = await post('/api/v1/tasks', body);
      console.log(`Created TASK #${t.ref} ${t.subject}\n  ${taskLink(t.ref)}`);
    }
  },

  async 'update-task'(project, file) {
    const { ref, story, status, ...rest } = readJson(file);
    if (!ref) throw new Error('update-task: "ref" is required');
    const t = await get(`/api/v1/tasks/by_ref?ref=${ref}&project=${project.id}`);
    const body = await patchBody(project, 'task', t, { status, ...rest });
    if (story !== undefined) body.user_story = (await storyByRef(project, story)).id;
    const u = await request('PATCH', `/api/v1/tasks/${t.id}`, body);
    console.log(`Updated TASK #${u.ref} ${u.subject}\n  ${taskLink(u.ref)}`);
  },

  async 'update-story'(project, file) {
    const { ref, epic, ...rest } = readJson(file);
    if (!ref) throw new Error('update-story: "ref" is required');
    const s = await storyByRef(project, ref);
    // An epic-only update sends no PATCH, so the story's version stays put.
    if (Object.keys(rest).length) {
      const body = await patchBody(project, 'userstory', s, rest);
      const u = await request('PATCH', `/api/v1/userstories/${s.id}`, body);
      console.log(`Updated US #${u.ref} ${u.subject}\n  ${storyLink(u.ref)}`);
    }
    if (epic) await linkToEpic(project, s, epic);
  },
};

// Adds the story to the epic. Existing epic links are kept (a story can belong
// to several epics); an existing link to this epic is left as it is.
async function linkToEpic(project, story, epicRef) {
  const e = await get(`/api/v1/epics/by_ref?ref=${epicRef}&project=${project.id}`);
  if ((story.epics ?? []).some((x) => x.id === e.id)) {
    console.log(`US #${story.ref} already in epic #${epicRef}`);
    return;
  }
  await post(`/api/v1/epics/${e.id}/related_userstories`, {
    epic: e.id,
    user_story: story.id,
  });
  console.log(`Linked US #${story.ref} to epic #${epicRef}`);
}

// Builds a PATCH body with only the given fields. Tags are left alone unless
// given (the default tag marks what Claude *created*, so edits don't add it).
async function patchBody(project, kind, item, f) {
  // Taiga rejects a PATCH without the current version (optimistic locking).
  const body = { version: item.version };
  for (const k of ['subject', 'description', 'tags', 'comment'])
    if (f[k] !== undefined) body[k] = f[k];
  if (f.blocked !== undefined)
    Object.assign(body, blockedFields(f.blocked, `update ${kind}`));
  if (f.status !== undefined) {
    const statuses = await get(`/api/v1/${kind}-statuses?project=${project.id}`);
    const st = statuses.find((x) => x.name.toLowerCase() === f.status.toLowerCase());
    if (!st) throw new Error(`No ${kind} status named "${f.status}"`);
    body.status = st.id;
  }
  return body;
}

const [cmd, ...args] = process.argv.slice(2);
if (!commands[cmd]) {
  console.error(`Commands: ${Object.keys(commands).join(', ')}`);
  process.exit(2);
}
try {
  const project = await login();
  await commands[cmd](project, ...args);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
