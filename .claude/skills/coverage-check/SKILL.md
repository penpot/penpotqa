---
name: coverage-check
argument-hint: <case ID(s) | suite | scenario description | spec file>
description: Check whether a scenario, a Qase case, a suite or a spec is covered in penpotqa — find the matching PENPOT cases in Qase (manual coverage) and the specs in tests/ that run them (automated coverage), cross-check the Qase automation field against the repo, and report the gaps and mismatches. Read-only. Use this skill whenever the user asks "is this covered?", "do we have a case/test for…", "is PENPOT-1234 automated?", "what's missing in suite X", "which cases does this spec cover", or wants a coverage gap report, even if they don't say Qase or coverage explicitly.
metadata:
  scope: workflow
---

# Coverage check

Answers one question: **is this covered, and how?** There are two layers:

- **Manual coverage**: a PENPOT case in Qase describes the scenario.
- **Automated coverage**: a spec in `tests/` runs that case. Specs link
  cases with `qase(<id> | [<ids>], '<title>')`.

The skill is **read-only**. It never writes to Qase or to the repo. When the
report finds something to fix (a wrong automation field, a missing case), it
suggests the fix. If the user wants a new case, hand over to
`qase-from-issue` or write it after explicit approval. If they want a new
test, go to `test-suite-patterns`.

## 1. Work out what is being checked

The input is one of these:

| Input                                           | Start from                                           |
| ----------------------------------------------- | ---------------------------------------------------- |
| Case ID(s): `1234`, `PENPOT-1234`               | Qase `qase_get` + the script for those IDs           |
| Suite name or ID                                | Qase cases in the suite + the script for all IDs     |
| Scenario in words ("drag a layer into a board") | Qase search by nouns/verbs + keyword search in specs |
| Spec file or folder                             | The script on that path + `qase_get` those IDs       |
| GitHub issue / PR                               | Its "steps to test", then each one as a scenario     |

If the input is vague ("are tokens covered?"), ask for the scenario or
narrow it to a suite before searching everything.

## 2. Qase side (manual coverage)

Check Qase works with the first call you need anyway. If the `mcp__qase__*`
tools are missing or fail on auth, ask the user to sign in (`/mcp` → qase →
Authenticate) and carry on with the repo side only, marking Qase as pending.

Before the first search, read
`.claude/skills/qase-from-issue/references/qase-notes.md`. It lists the enum
numbers (automation `0` = Not automated, `1` = To be automated,
`2` = Automated; status `2` = Deprecated; type `3` = Regression) and the QQL
limits. The main limit: QQL can't search step text, only title, description
and preconditions.

- **Case IDs**: `qase_get` each one with a `fields` projection (`title`,
  `suite_id`, `status`, `type`, `automation`, `steps` only when you need to
  compare the scenario in detail).
- **Suite**: find the ID with `qase_project_context` for `PENPOT`
  (`full: true` when it's past the first 100 suites), then use an aggregate
  query so you don't pull every step of every case:

  ```
  SELECT (id, FIRST(title), FIRST(type), FIRST(automation), FIRST(status)) entity = "case" and project = "PENPOT" and suite = "<suite>" GROUP BY id
  ```

- **Scenario**: search on the feature's nouns and verbs, not on a sentence.
  First see which suites hold matches, then list the cases in those suites:

  ```
  SELECT (suite, COUNT(id)) entity = "case" and project = "PENPOT" and (title ~ "<noun>" or title ~ "<verb>") GROUP BY suite
  ```

  Then `qase_get` the closest few with `steps` and decide whether each one
  covers the scenario **fully**, **partially** (say what's missing) or
  **not at all** (only related). A matching title isn't enough: read the
  steps and expected results.

Ignore deprecated cases (status 2) as coverage, but list them if they match,
because they may describe behaviour that a live case should cover now.

## 3. Repo side (automated coverage)

List the linked IDs with the bundled script. It handles single IDs, arrays
and `qase(` calls that span several lines:

```bash
node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs                 # every ID in tests/
node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests 1234 1235 # only these IDs
node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests/tokens    # one folder or area
```

Each output row is `<id>  <file>:<line>  <test title>  <skip|fixme>`.

- Rows with the ID `dynamic` come from parametrised tests (for example
  `for (const { role, qaseId } of roles)`). Open the file and resolve the IDs
  before you call a case uncovered.
- The script only sees `.skip`/`.fixme` on the test itself. Skips inside
  fixtures (`base.skip(...)` in `tests/enterprise/fixtures/`) and
  conditional `test.skip(condition)` inside the body don't show up, so open
  the test to check before you count it as running.
- `tests/enterprise/` runs in its own `enterprise` project, not in the daily
  `chrome` run. Say so when a case is only covered there.

For a **scenario** with no case ID, also grep the specs by keyword
(`grep -rniE "<noun>|<verb>" tests --include=*.spec.*`, including
`step('…')` texts). A test can cover a scenario without linking the case
that describes it.

Open the matching test and read its steps before you call it coverage. The
title can promise more than the test checks. Say what it actually asserts
(snapshot, `check…()` method, nothing).

## 4. Cross-check

For each case you found, compare Qase with the repo:

| Qase automation     | Spec in repo             | Verdict                                                           |
| ------------------- | ------------------------ | ----------------------------------------------------------------- |
| Automated (2)       | yes, running             | ✅ covered                                                        |
| Automated (2)       | none                     | ⚠️ marked automated but no spec links it                          |
| Automated (2)       | only skipped / fixme     | ⚠️ marked automated but the test doesn't run                      |
| Not / To be (0, 1)  | yes                      | ⚠️ automated but Qase doesn't say so (suggest updating the field) |
| To be automated (1) | none                     | 🟡 automation backlog                                             |
| Not automated (0)   | none                     | manual only, which is fine when the case is meant to stay manual  |
| any                 | yes, but case deprecated | ⚠️ the spec still runs a deprecated case                          |

Also flag IDs the script finds that don't exist in Qase (`qase_get`
returns not found). They're a typo or a deleted case.

**Confirm every ⚠️ with `qase_get` before reporting it.** QQL's index can
lag months behind: in December 2026 an aggregate search still returned
`automation: 2` for PENPOT-1466/1468/1469, which `qase_get` showed had been
set to Not automated in March. Use QQL to find candidates, and `qase_get`
(with a `fields` projection) for the values you report or propose to change.
Searching for deleted IDs returns nothing, not an error, so check missing
cases with `qase_get` too.

For a whole suite or folder, the counts are useful too: N cases, X
automated and running, Y backlog, Z mismatches.

## 5. Report

Keep it short and lead with the answer. Write every case and suite as a
link: case `[PENPOT-<id>](https://app.qase.io/case/PENPOT-<id>)`, suite
`[<title>](https://app.qase.io/project/PENPOT?suite=<id>)`, spec
`[file.spec.ts:42](tests/…/file.spec.ts#L42)`.

```
**Covered: partially.** <one sentence: what's covered and what isn't>

| Case | Suite | Qase automation | Spec | Verdict |
| ---- | ----- | --------------- | ---- | ------- |
| [PENPOT-1234](…) Title | [Layers](…) | Automated | [layers.spec.ts:42](…) | ✅ |
| [PENPOT-1240](…) Title | [Layers](…) | Automated | none | ⚠️ no spec |

Gaps: <scenario parts no case describes; cases with no running test>
Suggested fixes: <set automation field of PENPOT-x to …; add a case for …>
```

For a single scenario, also name the closest related cases you rejected
and why (for example "covers the toolbar entry point only"), so the user
can tell the search was wide enough.

End by offering the next step, without doing it: create the missing cases
(`qase-from-issue`, or a direct write after approval), fix the automation
fields (a Qase write needs approval for each case), or automate the backlog
cases.
