# Workflows

GitHub Actions used in this repo. Detailed docs are filled in as we need them — for now **Report triage**, **Ready for QA issues daily digest**, **Create release epic**, **OpenCode Agent**, **Suggest tests for a Penpot PR** and **Test my Penpot PR** are documented below.

The reports bucket and the AWS region come from the `AWS_S3_BUCKET` and `AWS_REGION` repository variables in every workflow; only the AWS keys are secrets. Report links use the region-less host (`https://<AWS_S3_BUCKET>.s3.amazonaws.com/...`).

| Workflow                                       | File                               | Trigger                    | Docs                                                     |
| ---------------------------------------------- | ---------------------------------- | -------------------------- | -------------------------------------------------------- |
| Report triage                                  | `release-triage.yml`               | Manual                     | ⬇️ [see below](#report-triage)                           |
| Daily Penpot Regression Tests on PRE           | `playwright_pre_daily.yml`         | Cloudflare cron + manual   | ⬇️ [see below](#daily-cron)                              |
| Deploy daily cron                              | `daily-cron-deploy.yml`            | Manual                     | ⬇️ [see below](#daily-cron)                              |
| Manual Penpot Tests for PR                     | `playwright_pr_manual.yml`         | Manual                     | _TBD_                                                    |
| Manual Penpot Tests (TESTS environment)        | `playwright_tests_manual.yml`      | Manual                     | _TBD_                                                    |
| Manual Enterprise Plan Tests (PRE environment) | `playwright_enterprise_manual.yml` | Manual                     | _TBD_                                                    |
| Manual Penpot Tests on any environment         | `playwright_any_env_manual.yml`    | Manual                     | [run-penpotqa README](../actions/run-penpotqa/README.md) |
| GitHub dashboard                               | `github-dashboard.yml`             | ?                          | _TBD_                                                    |
| Ready for QA issues daily digest               | `ready-for-qa-daily.yml`           | Scheduled + manual         | ⬇️ [see below](#ready-for-qa-issues-daily-digest)        |
| Create release epic                            | `release-epic.yml`                 | Manual                     | ⬇️ [see below](#create-release-epic)                     |
| OpenCode Agent                                 | `opencode-agent.yml`               | PR comment + manual        | ⬇️ [see below](#opencode-agent)                          |
| Suggest tests for a Penpot PR                  | `suggest-tests.yml`                | Manual + called            | ⬇️ [see below](#suggest-tests-for-a-penpot-pr)           |
| Test my Penpot PR                              | `test-my-penpot-pr.yml`            | Manual                     | ⬇️ [see below](#test-my-penpot-pr)                       |
| CodeQL                                         | `github-code-scanning/codeql`      | Scheduled (GitHub-managed) | —                                                        |
| Copilot code review                            | `copilot-pull-request-reviewer/*`  | On PR (GitHub-managed)     | —                                                        |
| pages-build-deployment                         | `pages/pages-build-deployment`     | On push (GitHub-managed)   | —                                                        |

---

## Daily cron

A Cloudflare Worker (`scripts/daily-cron`) starts `playwright_pre_daily.yml` at 20:00 Europe/Madrid, Sunday to Thursday, because GitHub's `schedule` event started it hours late. If GitHub rejects the request, the Worker posts the error to the daily report channel.

- **To change the time or the days:** edit `MADRID_HOUR` in `worker.ts` and `crons` in `wrangler.toml`, merge, and run **Deploy daily cron**.
- **Secrets:** `ORG_WORKFLOW_TOKEN` (needs Actions write on this repo), `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from the organization, and `MATTERMOST_WEBHOOK_DAILY_REPORT` from the **PRE** environment. The Worker keeps its own copy of the token, so run **Deploy daily cron** again when it's renewed.

---

## Report triage

Manual GitHub Action that triages QA failures for a release and files them in Taiga.

**File:** `release-triage.yml`

### When to run it

During **freeze week / release promotion**, once there's a daily PRE run you want triaged for the upcoming release. Typical flow: run it once early in freeze week to open the story, then re-run as needed (e.g. after new daily runs) to pick up newly appearing failures — old ones already triaged won't be touched again.

**You don't need to prepare anything in Taiga first** — the story and every task in it are created for you the first time you run this for a given `release_tag`. Just fill in `release_tag` and hit run; everything else has a sane default.

> **`release_tag` should be the release tag, e.g. `2.18` — not the full deployed build string** (e.g. `2.18.0-RC6-2-g5b3e36489c`, which is what `app_version` in the digest shows). Use the exact same short tag every time you triage a run during this release's freeze week, so they all pile into the same story. If you paste the full build string instead, every new build opens its own story and you lose the running history — the workflow warns (in the job summary) if `release_tag` ends in a `-g<commit>` suffix, but doesn't block the run, since intentionally reusing an existing story's exact tag to keep adding to it is also valid.

### What it does

1. **Finds the report to triage** — either the run ID you give it, or (default) the newest completed daily run on `main` from the `playwright_pre_daily.yml` workflow whose report is in S3, scheduled or launched by hand (the cron often starts hours late, so manual runs count too). If a newer daily run is still running, the job summary says so. The summary starts with the run, its date and the app version that were triaged.
2. **Downloads** that run's `results.json` and app version from S3, plus the enterprise suite's `results.json` if that run has one (the daily workflow's `tests_enterprise` job, added later — older runs won't have it, and that's fine, see below).
3. **Loads previous triage state** for this release tag from S3 (if any exists) — this is how it knows which failures it's already seen.
4. **Runs `scripts/triage.ts`**, which:
   - Parses the Playwright results — standard and enterprise together when both are available, merged into one clustering pass so they land in the same release story instead of two separate triages stepping on each other's state — and separates real failures from flaky tests (failed then passed on retry — flaky ones are counted in the digest but not filed). Tasks made up entirely of enterprise specs get an `[enterprise]` prefix in their subject so they're distinguishable from the rest of the story. If the enterprise report is missing for this run, it triages the standard suite only and closes no task in that run (otherwise every enterprise task would look fixed); the job summary warns about it.
   - **Clusters failures by root cause**, not by test: it normalizes each error message (strips timestamps, ids, line numbers, etc.) so the same underlying bug filed from different tests/runs hashes to the same cluster. Screenshot/visual-diff failures are clustered **strictly per spec file** instead — the error text (snapshot name, diff stats) is never part of that fingerprint, so every `toHaveScreenshot` failure in one file collapses into a single cluster/task no matter how many different diffs it covers.
   - Creates the release story in Taiga if it doesn't exist yet (subject `[release <tag>] Daily failures triage`, tagged `needs-triage` + `release-<tag>`, optionally linked under `epic_ref`).
   - Adds **one task per new cluster** (or per file with `group_by: file`, or per folder for screenshot failures with `group_by: folder` — functional bugs still get their own task) — see "What's in a task" below.
   - For clusters already known and still failing, comments on the story instead of creating a new task, so it doesn't spam duplicates.
   - **Auto-closes tasks for clusters whose error is no longer seen in the next triaged run** — closed status, assigned to `qa.integrations.bot`, with a comment explaining why. If someone already closed the task manually (see "Triage convention" below), it just adds a verification comment instead. This tracks every task it creates in all three `group_by` modes so nothing is silently un-closeable — see "Ad-hoc closing" below for sweeping a backlog or fixing a stray task by hand.
5. **Saves the updated state** back to S3 so the next run knows what's open, closed, and how many consecutive runs each cluster has failed/passed. State is saved even if the run throws partway through (a Taiga hiccup, a network blip), so a failed run doesn't strand already-created tasks out of state and cause duplicates on the next run.
6. **Exports the new clusters** for the AI investigation to `triage/clusters-release-<tag>-run-<id>.json` in the reports bucket (also written locally as `.triage/clusters.json`, dry runs included): each new cluster with its error, tests, files and Taiga task refs, plus the Penpot commits that may explain them. The range starts at the app version the last triage saw for this tag; on the first triage of a release (or after `reset_state`) it starts at the newest published Penpot release older than the deployed version (PRE on `2.20.0-RC7-24-g…` → `2.19.5`). Same version as last time → an empty range, a hint that a new cluster is flaky or environmental. Not written with `close_only`.
7. **Posts a digest** (new clusters / still-failing clusters / resolved clusters, plus flaky count, run id, and app version) to the job summary and to the **QA Triage** Mattermost channel (`qa-triage`), through the general `MATTERMOST_GH_ACTIONS_WEBHOOK` webhook (the channel is set in the workflow's `MATTERMOST_CHANNEL`).
8. **AI triage (`ai` input, on by default, skipped when there is no new cluster)**: for up to `max_clusters` new clusters, OpenCode says whether it is a Penpot change, a bug, a bug already reported, flaky or environment, with its confidence and evidence. The verdict goes at the top of each task's description and as an `ai:*` tag (`needs-human` when it is unsure). When it ends, one short notice goes to the same Mattermost channel (`:robot: AI analysis finished` and the count per verdict). A failure in this step never fails the triage. See [`triage-ai`](../actions/triage-ai/README.md).

**Re-running is safe.** Run it again with the same tag and it only adds _new_ clusters and closes _resolved_ ones — nothing gets duplicated.

### Ad-hoc closing

Two ways to close resolved tasks without filing a full triage:

- **`close_only` workflow input** — tick it when running "Report triage" from the Actions tab. Runs the same pipeline (finds the report, pulls state) but skips creating any new story/task; it only sweeps and closes tasks whose error is no longer present in the given run. Do not combine with `reset_state` — the workflow rejects that combination outright, since resetting state right before a close-only sweep would wipe out the very data it needs to know what's resolved.
- **`--close-ref <taskRef> [--close-ref <taskRef> ...]`** — CLI only (not wired into the workflow), force-closes specific Taiga tasks by their visible ref number (`#1234`), bypassing `results.json`/state entirely. Escape hatch for one-off closes or tasks that predate this tracking (e.g. old `group_by: file` tasks created before per-file tracking existed). Does **not** write `.triage/digest.md` or post to Mattermost.

Running `--close-only` by hand from a checkout works the same way, with the same Taiga env vars as the scheduled workflow:

```bash
TAIGA_URL=... TAIGA_USERNAME=... TAIGA_PASSWORD=... TAIGA_PROJECT=... \
  npx tsx scripts/triage.ts --results results.json --state .triage/state.json --close-only
```

`--results` is repeatable (`--results results.json --results results-enterprise.json`) to merge multiple suites' reports into one triage pass.

### Debugging a run

Every run logs a one-line summary of its inputs (results path, state path, mode, run id, app version, flags) at the top of the job log. The run id of the `results.json` being triaged (the daily regression run, not the triage workflow's own run) is also stamped into the digest, Taiga story/task descriptions, and the Mattermost post, so it's always traceable back to its source without decoding the report URL.

If the job log shows `⚠️ Fingerprint scheme changed since this state was last saved`, the script itself changed how it identifies a failure (e.g. a clustering fix) since the last run. To avoid mistaking "this failure's identity just changed" for "this is fixed," the run **skips auto-closing anything** that one time — still-failing clusters simply refile as "new" under their updated fingerprint, so dedupe the new task against the old one by hand. A first triage of a release or a `reset_state` run never shows it, as there is no state to compare. This self-resolves on the very next run; no action needed unless you also want to manually `--close-ref` any old entries you've confirmed are genuinely fixed (they're no longer auto-closeable once their fingerprint scheme is stale).

### What's in a task

Each task represents one failure cluster and includes:

- A one-line subject: the first Qase ID among the cluster's tests (if any are tagged), then the concise error + affected spec file(s) + test count, e.g. `Qase 1234 — expect(locator).toBeVisible() failed @ Cancel subscription — checkout.spec.ts (3 tests)`
- Spec files affected, and a **Qase IDs affected** summary line aggregating every Qase ID across the cluster's tests — including tests tagged with more than one ID (`qase([1234, 1235], ...)`), which are listed in full rather than truncated to the first
- The full list of failing tests in that cluster, each with its own Qase ID(s) (if tagged) and retry count
- The raw error for the cluster
- The run id and a link to the full HTML report for the triaged run

In `group_by: file` mode, tasks are per spec file instead, listing every failing test in that file (Qase IDs appear inline per test rather than as a separate summary line).

In `group_by: folder` mode, **screenshot/visual-diff failures** are bundled into one task per immediate parent folder (e.g. `dashboard/`), listing every affected spec file and its failing tests underneath — meant to be claimed as one unit of work when a shared cause (a viewport or theme change, say) invalidates snapshots across many files at once, so the update work can be split by folder without people stepping on each other. Repeated runs append newly-diffing files to the same folder task rather than opening a new one. **Functional (non-screenshot) failures are unaffected** — they still get their own one-task-per-cluster treatment, since each is a distinct bug rather than part of a shared visual cause.

### Triage convention

**Closing a task in Taiga = "triaged" (reviewed, fix pending).** The workflow respects that: a known cluster with a closed task shows as "triaged" in the digest instead of "needs triage", so it doesn't keep nagging once someone's looked at it. It only gets reopened automatically if it starts failing again as a _new_ cluster later.

### How to run it

1. Go to **Actions → "Report triage" → Run workflow**.
2. Fill in the inputs:

| Input           | Required | What it does                                                                                                                                      |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `release_tag`   | ✅       | Release tag, e.g. `2.18` — **not** the full build string. Taiga story gets tagged `release-2.18`. See the callout above.                          |
| `report_run_id` | ❌       | Only set if you want to triage a specific run instead of the newest daily run with a report.                                                      |
| `group_by`      | ❌       | `cluster` (default), `file`, or `folder` — controls task granularity in the story. See "What's in a task" for what `folder` mode does.            |
| `epic_ref`      | ❌       | Taiga epic number to link the story under.                                                                                                        |
| `reset_state`   | ❌       | `true` to forget all prior triage state for this tag (treats every failure as new). The old Taiga story is deleted for you automatically.         |
| `close_only`    | ❌       | `true` to sweep and close resolved tasks only — files nothing new. Cannot be combined with `reset_state` (the run fails fast if both are ticked). |
| `ai`            | ❌       | `true` to classify the new clusters with AI and write the verdict on their tasks (step 8). On by default; untick it to skip.                      |
| `max_clusters`  | ❌       | Most new clusters the AI classifies in one run (default `3`).                                                                                     |

### How it's built

- [`triage-resolve-report`](../actions/triage-resolve-report/README.md) (composite action): picks the daily run and downloads its results and app version (steps 1–2 above).
- [`triage-ai`](../actions/triage-ai/README.md) (composite action): the AI triage (step 8), with `scripts/triage-ai/`.
- `scripts/triage.ts`: everything else, including `reset_state` (`--reset`) and the digest in the job summary. Its header lists the environment variables it reads.
- The state is pulled and pushed with one `aws s3 cp` each, in the workflow. It's pushed even if the triage fails, so tasks already created aren't filed again.

### Good to know

- Requires the **PRE** environment (grants access to the Mattermost webhook secret).
- Needs the `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` and Taiga secrets, plus the `AWS_REGION` and `AWS_S3_BUCKET` repository variables, configured in repo settings — nothing to set up per run.
- Resolved tasks in Taiga are auto-assigned to `qa.integrations.bot`.
- If no daily run on `main` has a report in S3, the job ends green with a notice in the summary and Taiga is unchanged. A `report_run_id` without a report still fails, as it's usually a typo.
- `reset_state` deletes the old release story in Taiga itself (best-effort — if that call fails, e.g. the story was already gone, it logs and carries on rather than blocking the reset). You never need to delete it by hand first.

---

## Ready for QA issues daily digest

Daily Mattermost digest for the pirate: what's ready to review for the next release.

**File:** `ready-for-qa-daily.yml` · **Script:** `scripts/ready-for-qa/ready-for-qa.ts`

### What it does

1. Takes the milestone to review from the `READY_FOR_QA_MILESTONE` repo variable (**Settings → Secrets and variables → Actions → Variables**), e.g. `2.21.0`. **Update it when a release ships**; the run fails with a clear error if it's empty.
2. Reads every item of the penpot Project #8 and keeps the issues that:
   - have Status **Ready for QA**,
   - are of type **Feature** or **Enhancement**,
   - are on that milestone.
3. Makes sure each issue has its task in Taiga, in the release epic for the milestone (`2.21.0` → **Release 2.21**):
   - Enhancements go in the "Enhancements 2.21: …" story and features in "Features 2.21: …". A missing story is created ("Enhancements 2.21: Design test cases").
   - A task whose subject ends in `#<issue number>` counts as existing, including tasks created by hand. Missing ones are created as `<title> #<number>`, unassigned, in New, tagged `from-ready-for-qa-digest`.
   - If the epic doesn't exist, nothing is created and the post says so. Tasks are never changed or closed. If Taiga fails, the post still goes out with a warning.
4. Posts the full list to the **qa-notifications-digest** channel, through the general `MATTERMOST_GH_ACTIONS_WEBHOOK` webhook (the channel is set in the workflow's `MATTERMOST_CHANNEL`). Items that weren't in the last posted list are marked :new:, and each one links to its Taiga task.
5. Saves the list to `ready-for-qa/state.json` in the reports bucket (the `AWS_S3_BUCKET` repository variable) for the next run.

### How to run it

It runs on weekdays at 07:00 UTC. To run it by hand: **Actions → Ready for QA issues daily digest → Run workflow**.

- `milestone`: use another milestone for this run only, e.g. `2.22.0`, instead of `READY_FOR_QA_MILESTONE`. A run with an override doesn't update the saved list, so the next daily run still compares against the last normal run.
- `dry_run`: write the message to the job summary only; nothing is posted, saved or created in Taiga (the log lists the tasks it would create).

Locally:

```bash
GITHUB_TOKEN=$(gh auth token) npx tsx scripts/ready-for-qa/ready-for-qa.ts --dry-run --milestone 2.21.0
```

The token needs the `read:project` scope (`gh auth refresh -s read:project`). Taiga is skipped unless the `TAIGA_*` variables are set (see `.env.example`).

### Good to know

- Requires the **PRE** environment, the Taiga secrets and variables the release triage uses (`TAIGA_URL`, `TAIGA_USERNAME`, `TAIGA_PASSWORD`, `TAIGA_PROJECT`, `TAIGA_PUBLIC_URL`), and two secrets:
  - `MATTERMOST_GH_ACTIONS_WEBHOOK`: a general incoming webhook, not locked to one channel, created by someone who is a member of `qa-notifications-digest`.
  - `QA_GH_PROJECT_TOKEN`: a classic PAT with `read:project`, which the GitHub dashboard already uses.
- Issue titles are escaped in the message, so Markdown or `@channel`/`@all` in a title can't format the post or ping the channel.
- Each item shows since when it's Ready for QA: the last time its Status changed in the project, and how many days ago. New items come first, then the ones waiting longest.

---

## Create release epic

Creates the Taiga epic of a release and its recurring stories, so every release starts with the same list.

**File:** `release-epic.yml` · **Script:** `scripts/release-epic/create-release-epic.ts` · **Template:** `scripts/release-epic/template.json`

### What it does

1. Finds the **Release X.Y** epic, or creates it tagged `release-X.Y`.
2. Creates each story of the template in that epic, unassigned and without tags. A story counts as existing if it has the same name (case and spaces ignored) or matches the entry's `match` pattern, so stories added by hand or renamed are kept:
   - "Features X.Y: …" and "Enhancements X.Y: …" match by prefix (older releases used "Add new test cases").
   - "\<Smoke/regression\> test runs" also matches once renamed to "Smoke …" or "Regression … test runs".
3. Posts a summary with the links to **qa-notifications-digest** and the job summary. Running it again creates nothing new.

The daily triage story ("[release X.Y] Daily failures triage") is created by **Report triage**, not by this workflow.

### How to run it

**Actions → Create release epic → Run workflow**, with `version` as major.minor (e.g. `2.22`). Use `dry_run` first to see what it would create; it only reads Taiga.

Locally (with `TAIGA_*` in `.env`):

```bash
set -a; . ./.env; set +a
npx tsx scripts/release-epic/create-release-epic.ts --version 2.22 --dry-run
```

### Changing the list

Edit `scripts/release-epic/template.json`: one entry per story, with `{version}` replaced by the release version. Each entry takes `subject`, and optionally `description` and `match` (a case-insensitive regular expression for existing stories with another name).

### Good to know

- Requires the **PRE** environment, the Taiga secrets and variables the release triage uses and the `MATTERMOST_GH_ACTIONS_WEBHOOK` secret.
- In CI everything is created as the `TAIGA_USERNAME` account (`qa.integrations.bot`).

---

## OpenCode Agent

On-demand AI review of a PR against the team skills in `.claude/skills/`, posted as inline review comments.

**File:** `opencode-agent.yml`

### How to run it

- **From the PR:** write a comment in the PR conversation that starts with `/oc review-qa-pr`. Anything after the command is ignored: the review always follows the same prompt.
- **Manually:** Actions → OpenCode Agent → Run workflow, pick the branch and type the PR number. Useful to try changes to the workflow or the prompt from a branch before merging.

Only `estefafdez`, `lugarbos`, `tdelatorre` and `daniel-herrero` can trigger it — to add someone, add their GitHub login to both lists in the job's `if`.

### What it does

1. Reacts with 👀 to the comment.
2. Builds one prompt per diff part from [`.github/opencode/review-prompt.md`](../opencode/review-prompt.md), the name and description of every skill in `.claude/skills/` with `metadata.scope: code` in its frontmatter, and that part of the PR diff. Only `.claude/skills/`, `.github/opencode/` and the shared install action are checked out: the model can't open any other file, and the PR code is never checked out.
3. Runs OpenCode (pinned V1 CLI, same as penpot/penpot, installed by [`setup-opencode`](../actions/setup-opencode/README.md)) with the `OPENCODE_GO_API_KEY` repository secret. The model opens only the skills the diff touches and can't edit files, run commands, fetch URLs or read outside the checkout ([`.github/opencode/review.json`](../opencode/review.json)).
4. Posts one review for all the parts, headed with the model, reasoning level, commit and tokens used, with one inline comment per finding: the skill, the rule it breaks and why, plus a one-click `suggestion` when the fix fits in the commented line. The model writes the review and the workflow publishes it as is, like penpot/penpot: if a comment points to a line outside the diff, GitHub rejects the whole review and the run fails. If the run fails, it leaves a short comment with a link to it.

### Things to know

- **Skills and prompt come from the branch the workflow runs on**: `main` for comments, the chosen branch for manual runs. A new skill in `.claude/skills/` is picked up with no workflow change, as long as it has `scope: code`; skills with `scope: workflow`, or without the field, are not reviewed against.
- **Model:** `deepseek-v4.1-flash` with `high` reasoning by default. Set the `OPENCODE_MODEL` Actions variable to change the model (OpenCode Go model ID without the `opencode-go/` prefix, e.g. `hy4-flash-free` or `minimax-m3.1-flash`) and `OPENCODE_EFFORT` to change the reasoning level.
- **Diff size:** the model gets the diff without removed lines, split into parts of at most 15 KB ([`scripts/opencode/split-diff.ts`](../../scripts/opencode/split-diff.ts), whole hunks, file header repeated in each part). Each part is a separate model call ([`scripts/opencode/review-part.ts`](../../scripts/opencode/review-part.ts)), three at a time. When the model gives no answer (it can spend its whole output budget reasoning), the part is split into parts of about half its size and those are reviewed, at most twice (~7 KB, then ~3.5 KB); a part that still has no answer is named in the review summary. All comments are posted as one review. Over 150 KB, the PR is not reviewed and the workflow leaves a comment saying so. The review step stops after 40 minutes.

---

## Suggest tests for a Penpot PR

For Penpot devs without Claude Code: suggests which penpotqa tests to run for a penpot/penpot PR, with the inputs ready to paste into **Manual Penpot Tests on any environment**.

**File:** `suggest-tests.yml`

### How to run it

Actions → Suggest tests for a Penpot PR → Run workflow, and paste the PR URL or number. The answer is in the run summary after a few minutes. Anyone with write access to penpotqa can run it.

### What it does

1. Reads the PR's title, the start of its description and its changed files (at most 300) with the run's token. It doesn't read the diff, and it doesn't comment or write anywhere.
2. Builds the prompt from [`.github/opencode/suggest-tests-prompt.md`](../opencode/suggest-tests-prompt.md) plus the PR data, marked as data, never instructions.
3. Runs OpenCode with the [`suggest-tests`](../../.claude/skills/suggest-tests/SKILL.md) skill, the same CLI ([`setup-opencode`](../actions/setup-opencode/README.md)), model, secret and read-only config as the OpenCode Agent ([`review.json`](../opencode/review.json): no edits, commands, URLs or files outside the checkout). Only `tests/`, `pages/`, the skill and the OpenCode files are checked out.
4. Checks the inputs the model returns ([`check-suggested-inputs.ts`](../../scripts/opencode/check-suggested-inputs.ts)): a path is kept only when it's under `tests/`, outside `tests/enterprise/` and exists as a folder or spec, and `grep` only keeps characters that are safe to paste into a terminal. Anything left out is listed in the summary. When no path is left, the summary says not to run anything instead of giving an empty `tests`, which would run the whole suite.
5. Writes the answer in the run summary: the tests to run and why, the checked `tests` and `grep` inputs, the local command and, now and then, a note for QA. The checked inputs are also the job's outputs (`valid`, `tests`, `grep`, and `narrowed`, false when the suggested grep was dropped).

### Things to know

- **No Qase:** the suggestions come from the specs only, so there are no priorities or manual cases. For those, use `/suggest-tests` in Claude Code with a Qase account.
- **Cost:** one model call, roughly 40–100k tokens per run (the OpenCode Agent's reviews use about 90k on average). The job stops after 15 minutes.
- **penpot/penpot only:** penpot-nitrate is private, so the run's token can't read its PRs.

---

## Test my Penpot PR

For Penpot devs: suggests the penpotqa tests for a penpot/penpot PR and runs them against the dev's environment, in one run.

**File:** `test-my-penpot-pr.yml`

### How to run it

Actions → Test my Penpot PR → Run workflow, with the PR URL or number and the URL of the temporary environment you created for your branch. Both are required: environments are created by each dev, so the URL can't be worked out from the PR.

### What it does

1. Calls [Suggest tests for a Penpot PR](#suggest-tests-for-a-penpot-pr), which suggests the tests and checks the paths.
2. When at least one suggested path passes the check, calls **Manual Penpot Tests on any environment** with the checked `tests` and `grep`: the same run, labels, report link and AI hints as a manual run.
3. When no path passes, or the suggestion fails, runs nothing and says so in the summary: an empty selection would run the whole suite.

Everything shows on the same run page: the suggestion, then the results.

### Things to know

- **Both workflows stay usable on their own:** `suggest-tests.yml` and `playwright_any_env_manual.yml` also run from Actions as before. This one only calls them (`workflow_call`), so their logic isn't duplicated.
- **A dropped grep still runs:** if the suggested grep doesn't pass the check, the suggested paths run all their tests. The suggestion's summary says so.
- **Secrets:** the called workflows get the repository's secrets (`secrets: inherit`) and use the same ones as when run by hand: `OPENCODE_GO_API_KEY` and the PRE environment's AWS keys for the report.
- **Cost:** a suggestion (roughly 40–100k tokens), the test run, and the AI hints when tests fail.
