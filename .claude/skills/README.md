# Skills

Project skills for Claude Code in penpotqa. Claude loads a skill on its own
when a task matches its description; you can also run it by name, e.g.
`/coverage-check 1090`. Each skill lives in its own folder with a `SKILL.md`
and, for some, reference files or scripts.

| Skill                                                         | Use it to                                                                                                                                                                                      | Run with                               | Scope      |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------- |
| [`automate-case`](automate-case/SKILL.md)                     | Automate Qase cases end to end, from case IDs or a Taiga task: branch, case check, live try, plan, spec, run, Qase and Taiga updates, short PR summary.                                        | case IDs, suite or Taiga task          | `workflow` |
| [`coverage-check`](coverage-check/SKILL.md)                   | Check whether a scenario, Qase case, suite or spec is covered, manually (Qase) and automatically (specs), and find mismatches between them. Read-only.                                         | case IDs, suite, scenario or spec      | `workflow` |
| [`suggest-tests`](suggest-tests/SKILL.md)                     | For Penpot devs: suggest which tests to run against their branch from a PR, diff or description, with workflow inputs and the local command. Read-only.                                        | PR URL, branch or description          | `workflow` |
| [`qase-from-issue`](qase-from-issue/SKILL.md)                 | Turn a `penpot/penpot` or `penpot/penpot-nitrate` issue into PENPOT test cases in Qase, after checking for duplicates and outdated cases.                                                      | issue URL                              | `workflow` |
| [`bug-report`](bug-report/SKILL.md)                           | Draft and file a `penpot/penpot` bug issue from its template, after a duplicate search, listing the specs and Qase cases it affects.                                                           | bug description or failing test        | `workflow` |
| [`validate-issue`](validate-issue/SKILL.md)                   | Prepare the manual validation of a fixed issue or the "Ready for QA" queue: where to see it before and after, short steps, risks, a double-check of your file or screenshot, draft QA comment. | issue URL(s), or nothing for the queue | `workflow` |
| [`taiga-tasks`](taiga-tasks/SKILL.md)                         | Create Taiga epics, stories and tasks (tagged `created-from-claude`) after a preview. Needs `TAIGA_*` in `.env`.                                                                               | what to track or story ref             | `workflow` |
| [`spec-conventions`](spec-conventions/SKILL.md)               | Follow the conventions every spec needs: imports, file-scope page objects, team names, typed fixtures, null guards, steps and Qase IDs.                                                        | —                                      | `code`     |
| [`page-objects`](page-objects/SKILL.md)                       | Decide where a locator or method goes, and build pages and scoped components that mirror the Penpot UI.                                                                                        | —                                      | `code`     |
| [`test-suite-patterns`](test-suite-patterns/SKILL.md)         | Write specs and suites: assertions in page objects, fixtures, steps, waiting for saves, timing races, test data.                                                                               | —                                      | `code`     |
| [`visual-snapshots`](visual-snapshots/SKILL.md)               | Add, review or update `toHaveScreenshot` snapshots (Ubuntu 24.04, 1920x969, headless).                                                                                                         | —                                      | `code`     |
| [`js-to-ts-spec-migration`](js-to-ts-spec-migration/SKILL.md) | Migrate a `.spec.js` file, its fixtures and snapshots to TypeScript.                                                                                                                           | spec path                              | `code`     |

## Scope

Each `SKILL.md` has a `scope` under `metadata:` in its frontmatter (custom
keys go there in the Agent Skills format):

```yaml
metadata:
  scope: code
```

- `code`: rules for the code of the repo (specs, page objects, snapshots). The
  OpenCode PR review (`/oc review-qa-pr`) lists only these skills.
- `workflow`: tasks that work with Qase, Taiga or GitHub. Claude Code loads
  them as any other skill, but the OpenCode review ignores them.

`scope` is required. A skill without it is left out of the OpenCode review, and
the pre-commit hook (`scripts/skills/check-skills.ts`) blocks the commit.

## Reference files and scripts

- `coverage-check/scripts/spec-qase-ids.mjs`: lists the Qase IDs linked from
  the specs (`node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests 1090`).
- `suggest-tests/references/area-map.md`: maps Penpot code and features to
  the folders in `tests/` (keep it in step when folders move).
- `page-objects/references/workspace-map.md`: the workspace region map and
  where each legacy page object moves.
- `qase-from-issue/references/`:
  - `qase-notes.md`: enum values, custom field formats and QQL limits of the
    PENPOT project. Read before any Qase search or write.
  - `classification.md`: how to set type, smoke, automation and priority.
  - `outdated-cases.md`: handling cases and specs a change makes outdated.
  - `csv-format.md`: the Qase CSV import format (fallback when the MCP is down).

- `validate-issue/scripts/deployed.mjs`: shows which environments have an
  issue's fix (`node .claude/skills/validate-issue/scripts/deployed.mjs 13041`).
- `validate-issue/references/test-file.md`: how to build a test file for an issue
  with the Penpot MCP or a script (`scripts/penpot_file.py`), try it
  (`scripts/try-file.template.ts`) and share it.
- `taiga-tasks/scripts/taiga.mjs`: checks the Taiga project, reads, searches and
  creates stories and tasks (`node .claude/skills/taiga-tasks/scripts/taiga.mjs check`).

## Adding a skill

Every new skill needs, in the same commit:

1. `<name>/SKILL.md` with `name`, `description` and `metadata.scope` in its
   frontmatter (the description is what Claude matches tasks against).
2. `scope: code` if a diff can break its rules (specs, page objects,
   snapshots), `scope: workflow` if it's a task with Qase, Taiga or GitHub.
   When in doubt, `workflow`: a code skill is loaded into every OpenCode
   review.
3. A row in the table above, with the same scope in the Scope column.

The pre-commit hook runs `scripts/skills/check-skills.ts` when a commit touches
`.claude/skills/` or `tests/` and stops it if any of these is missing. Run it
by hand with `node scripts/skills/check-skills.ts`.

The same script checks that every `tests/…` path in
`suggest-tests/references/area-map.md` still exists. When you move or rename
a folder or spec in `tests/`, update the map in the same commit.
