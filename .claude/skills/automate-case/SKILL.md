---
name: automate-case
description: End-to-end workflow to automate PENPOT Qase cases in penpotqa, starting from case IDs or a Taiga task (case IDs taken from its title) — create the branch with the team's naming convention, read the cases and check they aren't automated yet, try the flow on the live app, agree on a plan, write the spec and page objects, run it with Qase reporting off and repeated to catch flakiness, update the Qase automation field after approval, stop before git, hand over a short PR summary that follows the repo's PR template, and move the Taiga task's status after approval. Use this skill whenever the user asks to automate one or more Qase cases, a suite or a Taiga automation task ("automate PENPOT-1234", "automatiza estos casos", "write the test for this case", "work on Taiga task 1631", a pasted Qase or Taiga link), even if they don't say "automate" explicitly.
metadata:
  scope: workflow
---

# Automate Qase cases

The order of the job, from branch to PR text. Each step points to the skill
that owns the details; don't repeat those rules here or in the code you write.

Stop and ask the user at: branch creation, the plan, any Qase or Taiga write,
any git action, and whenever the app doesn't behave as the case says.

## Input: case IDs or a Taiga task

The user gives Qase case IDs, a Qase link, or a Taiga task (ref or
`tree.taiga.io/project/kaleidos-qa/task/<ref>` link). For a Taiga task, read
it with the `taiga-tasks` script (credentials and setup are in that skill):

```bash
node .claude/skills/taiga-tasks/scripts/taiga.mjs task <ref>
```

- Automation tasks list the case IDs in the title, e.g.
  `Automate "Background blur" tests (PENPOT-3056, PENPOT-3049)`. Take the IDs
  from there; if the title has none, ask for them, don't guess from the
  description.
- Read the description too: it can hold a Qase suite link.
- Keep the task link for the PR summary and the status updates below.

## 1. Branch first

Before touching any file, create a branch named
`<submitter>/<type>/<short-description>`:

| Part          | Value                                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `submitter`   | The prefix the user already uses on their branches (`git branch -a`), or their `git config user.name`.                                  |
| `type`        | `feature` new tests · `fix` broken or flaky tests · `task` refactors, tooling, cleanup                                                  |
| `description` | Case IDs as `PENPOT-<id>-<id>-…` (e.g. `PENPOT-624-635-638`); without IDs, short kebab-case (`oops-page-tests`, `linux-snapshots-2.2`). |

Examples: `lugarbos/feature/PENPOT-624-635-638`, `cstanislav/fix/PENPOT-1180-1189`,
`tdelatorre/task/locators-refactor`.

1. Run `git status`. If there are uncommitted changes, tell the user and ask
   what to do with them; never stash or discard them yourself.
2. Propose the name and wait for the OK.
3. `git fetch origin && git switch -c <name> origin/main`.
4. With a Taiga task, offer to move it to **In progress** (see "Taiga updates"
   below).

## 2. Read the cases

- Get each case from Qase (title, preconditions, steps, expected results,
  `automation` field). Field values and QQL limits are in
  `qase-from-issue/references/qase-notes.md`.
- Check whether it's already automated or partly covered by a spec →
  `coverage-check`. Extend an existing spec rather than adding a near
  duplicate.

## 3. Try it on the live app

Walk the flow on the `BASE_URL` instance before writing code: real labels and
roles for locators, real timing, what actually changes on screen.

- If the app doesn't match the case, stop and say which: a product bug
  (→ `bug-report`) or an outdated case (propose the case fix; don't edit Qase
  yet).
- Probe the DOM of the exact route you test. Similar-looking screens (e.g. the
  dashboard and the Admin Console 404) can be different components.

## 4. Plan, then wait for the OK

Show a short plan:

- spec file (existing or new) and fixture (`fixtures.ts`; default
  `demoAccountApiFixture`, `demoAccountFileTest` for the editor);
- page objects: methods to reuse, new components and `check…()` methods →
  `page-objects`;
- steps per case, and which cases are merged into one test and why;
- what isn't worth automating, or can't be, and why.

Things to decide in the plan:

- **Email.** Demo accounts have a non-deliverable address and can never read
  email. To join a team, use `demoTeamWithInviteeTest` (the API invite token
  is enough). Use a Gmail address (`createInviteEmail()` + `helpers/gmail.js`)
  only for the actor whose email the test reads.
- **Snapshots.** Prefer page-object checks; add `toHaveScreenshot` only for
  what can't be checked otherwise → `visual-snapshots`.
- **Merging cases.** Merge only cases that run one after another on the same
  setup; the step layout and timeout are in `spec-conventions`, section 7.

## 5. Write it

Follow `spec-conventions` (imports, steps, Qase IDs), `page-objects` (where code
goes, no new methods in legacy `*-page.js`, no Qase data in page objects) and
`test-suite-patterns` (assertions, fixtures, waits, retries).

## 6. Run it

Always with Qase reporting off: `.env` sets `QASE_MODE=testops`, so a plain run
creates a Qase test run.

```bash
QASE_MODE=off npx playwright test <spec> --project=chrome
QASE_MODE=off npx playwright test <spec> --project=chrome --repeat-each=3
npx prettier --write <changed files>
npx tsc --noEmit -p . 2>&1 | grep -E '<changed files>'   # main has unrelated errors
```

- A failure in the repeated run is flakiness: fix it (→ `test-suite-patterns`,
  self-healing retries and durable signals), don't raise timeouts.
- If a test fails because of a real product bug, keep the test asserting the
  correct behaviour and tell the user; don't make it pass on the bug.

## 7. Update Qase

Propose setting `automation` to Automated (`2`) on each case, plus any step
change the case needs to match the test. Write only after the user approves.

## 8. Stop before git

List the changed files with one line each and ask before `git add`, commit
or push. Never commit or push on your own, even when everything passes.

## 9. PR summary

Hand over the text for `.github/pull_request_template.md` in one markdown code
block, ready to paste. Keep it short: one line of description, one bullet per
file or change, no paragraphs. Tick a checkbox only if it was actually done
(e.g. leave the Qase one unticked if the user hasn't approved that write yet).
Drop the optional sections that have nothing to say. With a Taiga task, put
its link in "Taiga URL" (the template's example points to a story, `/us/`;
for a task the link is `/task/<ref>`); without one, drop that section.

```markdown
# Done Definition Checks

## Taiga URL (optional)

[Taiga Ticket: 1631](https://tree.taiga.io/project/kaleidos-qa/task/1631)

## Description

Automates PENPOT-624, 635 and 638 (dashboard › file thumbnails).

## Solution

- `tests/dashboard/dashboard-thumbnails.spec.ts`: new tests; 635 and 638 merged into one test.
- `pages/dashboard/files-grid-component.ts`: new `checkThumbnailIsVisible()`.
- No new snapshots.

## How to test

- [x] Check the code
- [x] Update the test case in Qase (Automation Status field or steps changed)
- [x] It complies with the test conventions
- [x] There are no missing snapshots
- [x] The tests run OK (3/3 with `--repeat-each=3`)
```

Below the block, in plain text, mention anything the reviewer should know that
doesn't fit the template: a bug found, a case that needs updating in Qase, a
known flaky step.

With a Taiga task, once the PR is open, offer to add its link to the task and
move the task to **Ready for test** (see "Taiga updates").

## Taiga updates

Only with a Taiga task, and only after the user says yes to that specific
change. Task statuses are New, In progress, Ready for test, Closed, Needs Info
and Rejected (`check` lists the current ones).

| When                  | Status         | Comment         |
| --------------------- | -------------- | --------------- |
| Branch created        | In progress    | —               |
| PR open               | Ready for test | `PR: <PR link>` |
| Blocked on a question | Needs Info     | the question    |

Get the PR link with `gh pr view --json url -q .url`. Always propose the PR
comment when a PR exists, even if the user doesn't want the status changed:
then send the comment alone.

Write a JSON file in the session scratchpad (not the repo) and run
`update-task`. It changes only the fields given; `comment` is added to the
task's activity:

```bash
# <scratchpad>/task.json: {"ref": 1631, "status": "Ready for test", "comment": "PR: https://github.com/penpot/penpotqa/pull/1040"}
node .claude/skills/taiga-tasks/scripts/taiga.mjs update-task <scratchpad>/task.json
```

Don't move a task to Closed unless the user asks.
