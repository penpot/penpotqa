---
name: suggest-tests
argument-hint: <penpot PR URL | local penpot branch | description of the change>
description: For Penpot developers — suggest which penpotqa end-to-end tests to run against their branch or environment, from a penpot/penpot (or penpot-nitrate) PR, a local branch diff or a plain description of the change. Maps the change to the specs in tests/, suggests new e2e coverage to QA only for critical and high priority workflows (logic belongs in unit tests), optionally looks up the PENPOT cases in Qase in read-only mode to list related cases that aren't automated, and hands over ready-to-use inputs for the "Manual Penpot Tests on any environment" workflow and the equivalent local command. Never writes to Qase or the repo. Use this skill whenever someone asks "which tests should I run for my change/branch/PR?", "what's covered for this feature?", "suggest e2e tests for this PR", "qué tests lanzo para mi rama", or wants to test their Penpot branch with penpotqa, even if they don't say Qase.
metadata:
  scope: workflow
---

# Suggest tests for a Penpot change

The person using this skill is usually a **Penpot developer, not QA**. They
know the Penpot code well, but not penpotqa or Qase. They want a short answer:
which tests to run against their branch or environment, and how to run them.

## Hard rules

- **Read-only, always.** Don't write to Qase, the repo, GitHub or Taiga, even
  if asked. Use only these Qase tools: `qase_get`, `qase_list`, `qql_search`,
  `qql_help`, `qase_project_context`, `qase_tool_help`. If the person wants a
  case created, changed or marked automated, tell them to ask the QA team
  (or point a QA member to `qase-from-issue` / `coverage-check`).
- **Don't run tests or workflows yourself.** Hand over the inputs and the
  command. Offer to run the local command only if the person asks, and only
  after they confirm the URL.
- **Only suggest what can run.** Leave out `tests/enterprise/` (it isn't part
  of the `chrome` project) and say that `@external` tests are always skipped.
  Never suggest a test that's `.skip` or `.fixme`.
- **Qase is optional.** Many devs have no Qase account. Never block on it:
  the repo has everything needed for the automated part.

## New coverage: only critical and high workflows

Priority decides **what new coverage to suggest to QA**, not which existing
tests the dev runs:

- **Tests to run and manual checks**: chosen by relevance to the change,
  whatever their priority. Any existing test that exercises the changed
  code is worth running. Show the priority so the dev can see what matters
  most.
- **New coverage for QA** (the "For QA" block): suggest a new e2e test or
  case only for a **Critical or High** workflow. penpotqa covers only those
  end to end. Everything else belongs at a lower level in penpot: unit
  tests (`frontend/test`, `common/test`, `backend/test`, render-wasm tests)
  and Penpot's own Playwright UI tests in `frontend/playwright/` (mocked
  backend, run in Penpot's CI). Logic a unit test can check (names,
  parsing, geometry maths, data transforms, validation) belongs there, so
  for those gaps suggest a unit test to the dev instead. Never suggest
  covering every workflow or every variant.

**Deciding whether a workflow is critical or high:**

- **With Qase**: use the case's priority: Critical (`4`) and High (`1`)
  qualify; Medium (`2`), Low (`3`) and no priority (`0`) don't.
- **Judgement, in some cases**: when a workflow is plainly critical by the
  criteria below but its case has no priority or a low one, treat it as
  critical. Say why in one line and add "review the priority" to "For QA".
- **Without Qase** (repo-only): priorities aren't known. Apply the criteria
  yourself, and say so when you suggest new coverage.

A workflow is **critical or high** by the failure impact scale in
[`qase-from-issue/references/classification.md`](../qase-from-issue/references/classification.md#failure-impact-scale):
**Critical** when the user can't complete their work or risks losing data
(can't open a file, save fails, component changes aren't kept), **High**
when a core feature breaks and needs a workaround (fill not applied, grid
layout collapses). One more variant of a flow that works (another format,
size or shape type), a cosmetic detail or a rare option is Medium or Low,
so no new e2e coverage is suggested for it.

## 1. Understand the change

| Input                                   | How to read it                                                                                                         |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| penpot/penpot or penpot-nitrate PR URL  | `gh pr view <url> --json title,body,files` and `gh pr diff <url> --name-only`. Read-only `gh` calls only.              |
| Local penpot checkout                   | Ask for the path and base branch; `git -C <path> diff --stat <base>...HEAD` and `git -C <path> log --oneline <base>..` |
| Description ("I changed the flex gaps") | Use it as is; ask one question if it's too vague to pick an area.                                                      |
| Penpot issue                            | Its title, body and "steps to reproduce"; then the linked PR if there is one.                                          |

From the input, write down in a few words:

- **What changed for the user**: the features and UI areas touched (e.g.
  "flex layout gap inputs in the design tab"). A change in shared code
  (geometry, shape types, file changes, the renderer) touches many areas:
  list the ones the change actually affects, not every possible one.
- **Risk**: UI-only, data/model, backend RPC, renderer. Model, backend and
  renderer changes deserve a wider selection.
- **Tests in the change**: penpot's own tests in the diff, at any level:
  unit tests under `*/test/` and Playwright UI tests under
  `frontend/playwright/` (specs in `frontend/playwright/ui/specs/`, data
  in `frontend/playwright/data/`). These aren't penpotqa tests and devs
  don't run them with this skill. If they check the changed behaviour,
  that part is covered, and the bug itself is never a gap for QA. The
  penpotqa run then confirms that the workflows around it still work.

If `gh` isn't installed or authenticated, ask for the list of changed files
or a description instead.

## 2. Find the specs (automated coverage)

Start from [references/area-map.md](references/area-map.md): it maps Penpot
code paths and features to folders in `tests/`. It's a starting point, so
confirm with the repo:

```bash
# Tests, their Qase IDs and titles in an area (rows: <id>  <file>:<line>  <title>  <skip|fixme>)
node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests/composition/layouts/flex

# Keyword search in titles and steps, all areas
grep -rniE "<noun>|<verb>" tests --include=*.spec.* -l
```

Search on the feature's nouns and verbs as the UI names them ("gap",
"padding", "boolean", "variant"), not Penpot's internal names. Grep page
object methods too: a spec that calls a method of the changed panel
(`grep -rn "layoutContainer\." tests`) exercises it even when its title
doesn't say so.

Open the closest specs and skim the test titles and steps to decide how
relevant each one is:

- **Must run**: tests the changed behaviour directly.
- **Worth running**: tests a neighbouring feature that uses the changed code
  (e.g. grid layout after a change in shared layout code).

Priority doesn't filter this list. With Qase, get the priorities of all
candidate IDs in one call, to show them and to put Critical and High first:

```
SELECT (id, FIRST(title), FIRST(priority)) entity = "case" and project = "PENPOT" and id in [<id>, <id>] GROUP BY id
```

Drop rows marked `skip`/`fixme`. Keep the list short: a folder is better than
fifteen specs from it, and a few `grep` IDs are better than a whole folder
when only two tests matter.

## 3. Qase (optional, read-only)

Check Qase with the first call you need. If the `mcp__qase__*` tools are
missing or fail on auth, say once: "Qase isn't available, so these results
come from the repo only. Sign in with `/mcp` → qase if you have a Qase
account." Then go to step 4.

When it works, read
[`qase-from-issue/references/qase-notes.md`](../qase-from-issue/references/qase-notes.md)
first (enum numbers, QQL limits: no search in step text). Then find the
related cases that the specs **don't** cover, so the dev knows what to check
by hand:

```
SELECT (suite, COUNT(id)) entity = "case" and project = "PENPOT" and (title ~ "<noun>" or title ~ "<verb>") and status != 2 GROUP BY suite
SELECT (id, FIRST(title), FIRST(automation)) entity = "case" and project = "PENPOT" and suite = "<suite>" and status != 2 GROUP BY id
```

**Narrow the search with the change's own conditions.** A broad noun ("export",
"suffix") returns dozens of near-identical cases. Before searching, write
down the conditions under which the bug or feature applies (from the PR's
"what", "why" and tests), and turn them into filters:

- Put what must be in the title in `and`, not `or`: both "export" and
  "suffix", not either one.
- Leave out the cases the PR says were already fine or aren't affected.
  Many titles state the condition: "Suffix is **not** provided",
  "with different sizes" (several export rows → a ZIP). Drop them with
  `and title !~ "not provided"`, or skip them when you read the list.
- When the condition only shows in the steps (one export row vs several,
  design tab vs view mode), read the steps of the candidates and keep the
  ones that match. QQL can't search step text.

Example from penpot/penpot#13125 (suffix repeated on **single-file** WASM
exports; ZIPs and no-suffix exports were fine). `title ~ "export" or
title ~ "suffix"` returned 60 cases; this returned 6:

```
SELECT (id, FIRST(title), FIRST(priority), FIRST(automation)) entity = "case" and project = "PENPOT" and status != 2 and title ~ "export" and title ~ "suffix" and title !~ "not provided" and title !~ "different sizes" GROUP BY id
```

PENPOT-348 (Critical) is automated, so it goes in "Run these". Reading the
steps of the rest left PENPOT-1795 (High, View mode), 400 and 401 (Medium,
design tab) as manual checks that export one file with a suffix; 1793 and
1794 use two rows, so they get a ZIP.

Keep cases with no spec linking them (compare with the IDs from step 2).
Read the steps (`qase_get` with `fields: ["title", "steps"]`, or one
`qql_search` with `id in [...]` for several) only for the candidates. Limit
the list to the cases closest to the change, at most about ten.

While reading cases and specs, note anything QA should know (see "For QA" in
step 4): a critical or high workflow the change touches has no test at any
level, a case's expected result contradicts the change (e.g. a file name
without the suffix the case adds), or a plainly critical workflow has no
priority.

## 4. Answer

Lead with what to run. Link specs as `[file.spec.ts](tests/…/file.spec.ts)`
and cases as `[PENPOT-<id>](https://app.qase.io/case/PENPOT-<id>)`.

```
**Run these** (about N tests, ~M min):

| Run | What | Why |
| --- | ---- | --- |
| Must | [flex-layout.spec.ts](…) PENPOT-<id> (Critical) | adds, edits and removes gaps |
| Worth it | tests/composition/layouts/grid (High) | shares the layout code you changed |

**Already covered by tests in your change**: <unit or frontend/playwright: what they check, one line>

**Workflow inputs** — Actions → *Manual Penpot Tests on any environment* → Run workflow:
- base_url: <your environment's URL>
- tests: tests/composition/layouts/flex tests/composition/layouts/grid
- grep: (empty)

**Or locally**, with penpotqa cloned and installed:
QASE_MODE=off BASE_URL=<url> LOGIN_PWD=any-value \
  npx playwright test --project=chrome --grep-invert @external tests/composition/layouts/flex tests/composition/layouts/grid

**Not automated, check by hand** (from Qase):
- [PENPOT-1795](…) Export path (SVG) from View mode with a suffix (High)
- [PENPOT-400](…) Export Text (SVG), suffix is provided (Medium)

**For QA (optional)**: pass this on to the QA team if you like:
- [PENPOT-1795](…) expects `<Path name>.svg`, without the suffix the case adds.
```

Leave out the "tests in your change" line when the change brings none. If
the change only touches logic its own tests already cover and no workflow
in penpotqa depends on it, say so: no penpotqa run is needed.

The **For QA** block is optional: add it only when you found something.
It's where new coverage is suggested, so it follows the critical and high
rule above. Put in only problems that come up while answering: a critical
or high workflow has no test at any level (penpot's unit and
`frontend/playwright` tests count), a Qase case contradicts the
change, a spec that should cover it is skipped or doesn't check the
outcome, or a plainly critical workflow has no priority. Never list missing
variants (more formats, sizes or shape types) as gaps. When the missing
check is logic, suggest a unit test in penpot to the dev instead of an e2e
case. Keep it to three lines at most, and don't go looking for more.
Write each line so the dev can paste it to QA as is. Don't fix anything
yourself: the skill stays read-only.

Notes for the answer:

- `grep` matches test titles, which end in `(Qase ID: <ids>)`, so `2204|2205`
  selects cases by ID. Combine it with the narrowest `tests` path.
- Estimate time roughly from the number of tests: about 1 minute each,
  split across the 3 workers that run in parallel by default
  (`playwright.config.ts`); say "roughly".
- If no penpotqa test covers the change, say so plainly and suggest the
  closest area as a smoke check. Suggest new coverage to QA only when the
  workflow is critical or high; otherwise point to a unit test in penpot.
- Add one line on reading results: failures and screenshot differences are
  explained in
  [the action's README](../../../.github/actions/run-penpotqa/README.md#reading-the-results);
  if unsure whether a failure is theirs, ask QA.
- If the Qase part was skipped, say so in one line at the end.
