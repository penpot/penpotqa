---
name: taiga-tasks
argument-hint: <what the tasks are about | story ref | list of tasks>
description: Create Taiga epics, user stories and tasks for the QA project, all tagged created-from-claude — check the project and look for existing epics, stories and tasks first, preview every item (epic, story, subject, description, tags, assignee, status) and create them only after explicit approval, then report the refs and links. Uses the TAIGA_* variables in .env through a small script, no MCP needed. Use this skill whenever the user asks to "create a task/ticket/story in Taiga", "open Taiga tasks for these failures/bugs/follow-ups", "add this to Taiga", or pastes a list of things to track — even if they only say "ticket" or "task" without naming Taiga.
metadata:
  scope: workflow
---

# Taiga tasks

Creates epics, stories and tasks in the QA Taiga project through
`scripts/taiga.mjs` (in this skill's folder). Everything that writes to Taiga
is visible to the team, so the rule is the same as for Qase writes: **look
first, preview, write only after an explicit yes.**

Every epic, story and task the script creates carries the
**`created-from-claude`** tag, added by the script on top of any tags in the
input file, so the team can filter what came from Claude. Don't remove it,
and show it in the preview's Tags column.

Not for the release triage: failing-test clusters from a report are handled
by `scripts/triage.ts` and the `Report triage` workflow
(`.github/workflows/README.md`). Don't create those tasks by hand, or the
triage state file won't know about them and will open duplicates.

## Setup

The script reads these from `.env` (placeholders in `.env.example`):

| Variable           | Value                                                       |
| ------------------ | ----------------------------------------------------------- |
| `TAIGA_URL`        | API host: `https://api.taiga.io` on Taiga cloud             |
| `TAIGA_PUBLIC_URL` | Optional web host for links; defaults to `tree.taiga.io`    |
| `TAIGA_USERNAME`   | The user's own account (the bot is only for CI)             |
| `TAIGA_PASSWORD`   | Its password                                                |
| `TAIGA_PROJECT`    | `kaleidos-qa` (the part after `/project/` in the Taiga URL) |

Never ask for the password in the chat or print `.env`. If a variable is
missing, the script says which one; tell the user to add it to `.env`.

Run every command from the repo root:

```bash
S=.claude/skills/taiga-tasks/scripts/taiga.mjs
node $S check                # project, task statuses, members, tags
node $S search <text>        # existing epics, stories and tasks matching the text
node $S story <ref>          # a story, its description and tasks
node $S task <ref>           # a task, its story and description
node $S create-epic <file>   # writes
node $S create-story <file>  # writes
node $S create-tasks <file>  # writes
node $S update-task <file>   # writes: {ref, subject?, description?, tags?, status?, story?, comment?, blocked?}
node $S update-story <file>  # writes: {ref, subject?, description?, tags?, status?, comment?, epic?, blocked?}
```

Input files for the create commands go in the session scratchpad, not in the
repo.

## How to run it

### 1. Check the connection and the project

Run `check` once per session. It confirms the credentials work and gives the
real status names, member usernames and tags, so the preview uses values that
exist. Don't guess them.

### 2. Work out the story

Every task belongs to a user story.

- The user gave a story ref → `story <ref>` to see it and its current tasks.
- They didn't → `search` with the key words. If a story fits, propose it. If
  none does, propose a new story (subject, description, tags, optional epic
  ref) as part of the preview.
- The work is big enough for an epic (several stories) → propose the epic
  too. Create it first, then the stories with its ref in `epic`.

### 3. Look for duplicates

`search` the key words of each task. If a task already covers it (open or
recently closed), say so in the preview and leave it out unless the user
wants it anyway. A closed task about the same thing is worth linking in the
new task's description.

### 4. Preview

Show one table, nothing written yet:

| #   | Story | Subject | Tags | Assignee | Status | Blocked |
| --- | ----- | ------- | ---- | -------- | ------ | ------- |

and each task's description below it. Conventions:

- **Subject**: short and specific, what needs doing or what's broken
  ("Snapshot drift in layout-flex specs after 2.18", not "Fix tests").
- **Description** (Markdown): context, steps or the failing spec
  (`tests/...spec.ts`), the Qase case (`PENPOT-1234`), the GitHub issue or PR
  and the environment (PRE, HOURLY…) when they apply.
- **Tags**: always `created-from-claude`, plus any the user asks for. Prefer
  tags `check` returned over new ones.
- **Assignee, status**: only values `check` returned. Leave them out if the
  user didn't ask; Taiga uses the project defaults (status "New",
  unassigned).
- **Blocked**: Taiga's blocked flag, only when the user asks for it (e.g.
  "until the change is on PRE"). Give the reason as `"blocked": "<note>"`;
  `"blocked": false` in `update-task` or `update-story` unblocks.

Ask for an explicit yes on the whole list. If the user changes something,
show the changed preview again.

### 5. Create

Write the file and run it. Don't list `created-from-claude` in `tags`; the
script adds it.

`create-epic`:

```json
{ "subject": "...", "description": "...", "tags": ["qa"] }
```

`create-story` (`epic` is an optional epic ref; `assignee` and `status` are
optional and checked before anything is created):

```json
{
  "subject": "...",
  "description": "...",
  "tags": ["qa"],
  "epic": 118,
  "assignee": "username",
  "status": "In progress"
}
```

`create-tasks` (`story` is the story ref; only `subject` is required per task):

```json
{
  "story": 1234,
  "tasks": [
    {
      "subject": "...",
      "description": "...",
      "tags": ["qa"],
      "assignee": "username",
      "status": "New",
      "blocked": "Until the 2.21 changes are on PRE"
    }
  ]
}
```

`create-tasks` checks every assignee and status before creating anything, so
a typo fails without leaving half the list created. If it fails halfway
anyway (network, Taiga), report which tasks exist and don't rerun the whole
file: rerun only the missing ones.

### 6. Report

List each created epic, story and task with its ref and link. Nothing else to do:
the skill doesn't commit or touch the repo.
