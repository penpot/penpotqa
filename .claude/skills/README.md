# Skills

Project skills for Claude Code in penpotqa. Claude loads a skill on its own
when a task matches its description; you can also run it by name, e.g.
`/coverage-check 1090`. Each skill lives in its own folder with a `SKILL.md`
and, for some, reference files or scripts.

| Skill                                                         | Use it to                                                                                                                                               | Run with                          | Scope      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------- |
| [`automate-case`](automate-case/SKILL.md)                     | Automate Qase cases end to end, from case IDs or a Taiga task: branch, case check, live try, plan, spec, run, Qase and Taiga updates, short PR summary. | case IDs, suite or Taiga task     | `workflow` |
| [`coverage-check`](coverage-check/SKILL.md)                   | Check whether a scenario, Qase case, suite or spec is covered, manually (Qase) and automatically (specs), and find mismatches between them. Read-only.  | case IDs, suite, scenario or spec | `workflow` |
| [`qase-from-issue`](qase-from-issue/SKILL.md)                 | Turn a `penpot/penpot` or `penpot/penpot-nitrate` issue into PENPOT test cases in Qase, after checking for duplicates and outdated cases.               | issue URL                         | `workflow` |
| [`bug-report`](bug-report/SKILL.md)                           | Draft and file a `penpot/penpot` bug issue from its template, after a duplicate search, listing the specs and Qase cases it affects.                    | bug description or failing test   | `workflow` |
| [`taiga-tasks`](taiga-tasks/SKILL.md)                         | Create Taiga epics, stories and tasks (tagged `created-from-claude`) after a preview. Needs `TAIGA_*` in `.env`.                                        | what to track or story ref        | `workflow` |
| [`page-objects`](page-objects/SKILL.md)                       | Decide where a locator or method goes, and build pages and scoped components that mirror the Penpot UI.                                                 | —                                 | `code`     |
| [`test-suite-patterns`](test-suite-patterns/SKILL.md)         | Write specs and suites: assertions in page objects, fixtures, steps, waiting for saves, timing races, test data.                                        | —                                 | `code`     |
| [`visual-snapshots`](visual-snapshots/SKILL.md)               | Add, review or update `toHaveScreenshot` snapshots (Ubuntu 24.04, 1920x969, headless).                                                                  | —                                 | `code`     |
| [`js-to-ts-spec-migration`](js-to-ts-spec-migration/SKILL.md) | Migrate a `.spec.js` file, its fixtures and snapshots to TypeScript.                                                                                    | spec path                         | `code`     |

## Scope

Each `SKILL.md` has a `scope` field in its frontmatter:

- `code`: rules for the code of the repo (specs, page objects, snapshots). The
  OpenCode PR review (`/oc review-qa-pr`) lists only these skills.
- `workflow`: tasks that work with Qase, Taiga or GitHub. Claude Code loads
  them as any other skill, but the OpenCode review ignores them.

A skill without `scope` is treated as `workflow`.

## Reference files and scripts

- `coverage-check/scripts/spec-qase-ids.mjs`: lists the Qase IDs linked from
  the specs (`node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests 1090`).
- `page-objects/references/workspace-map.md`: the workspace region map and
  where each legacy page object moves.
- `qase-from-issue/references/`:
  - `qase-notes.md`: enum values, custom field formats and QQL limits of the
    PENPOT project. Read before any Qase search or write.
  - `classification.md`: how to set type, smoke, automation and priority.
  - `outdated-cases.md`: handling cases and specs a change makes outdated.
  - `csv-format.md`: the Qase CSV import format (fallback when the MCP is down).

- `taiga-tasks/scripts/taiga.mjs`: checks the Taiga project, reads, searches and
  creates stories and tasks (`node .claude/skills/taiga-tasks/scripts/taiga.mjs check`).

## Adding a skill

Create `<name>/SKILL.md` with `name`, `scope` (`code` or `workflow`, see
above) and `description` in its frontmatter (the description is what Claude
matches tasks against), and add a row to the table above.
