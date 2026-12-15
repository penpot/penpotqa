# Run Penpot QA suite

Run the penpotqa end-to-end tests against **any Penpot URL**, for example a
temporary environment built from your development branch. You choose which
tests to run; everything else (installing the suite and the browser, skipping
what can't run, the report) is handled for you, and you don't need a copy of
penpotqa.

Contents:

- [Testing your Penpot branch](#testing-your-penpot-branch)
- [Using the action from another workflow](#using-the-action-from-another-workflow)
- [Choosing what to run](#choosing-what-to-run)
- [What is always skipped](#what-is-always-skipped)
- [Reading the results](#reading-the-results)
- [Running the same tests locally](#running-the-same-tests-locally)
- [For QA: maintaining this](#for-qa-maintaining-this)

## Testing your Penpot branch

1. **Get a temporary environment for your branch** from infra, and note its
   URL.
2. In penpotqa, open **Actions → Manual Penpot Tests on any environment → Run
   workflow**, and fill in:
   - `base_url` (required): the temporary environment's URL
   - `tests`: the folders or specs your change touches, e.g. `tests/tokens`
     (empty = everything, which takes hours)
   - `grep` (optional): a title or Qase ID filter, e.g. `2204|2205`
   - `repeat_each`: `1`, or more to check whether a failure is flaky
3. **Read the results** on the run page: a summary table and the report
   artifact. See [Reading the results](#reading-the-results).

You need **write access to penpotqa** to run workflows. The environment must
be reachable from GitHub (public URL, valid HTTPS certificate) and have demo
users enabled, which infra's temporary environments do.

## Using the action from another workflow

### Requirements

The Penpot instance under test needs:

- **To be reachable from the job's runner.** If you start Penpot with Docker
  Compose in the same job, `http://localhost:9001` works.
- **Demo users enabled** (`enable-demo-users` in `PENPOT_FLAGS`). Every test
  creates its own disposable account through the API, so no login or test data
  is needed. See _10. Demo account fixture logic_ in the
  [main README](../../../README.md).
- **The WASM renderer available.** Test accounts are created with
  `renderer: 'wasm'`, so the instance must serve the render-wasm bundle (the
  standard Penpot bundles and images do).

The runner should be **Ubuntu 24.04** (`ubuntu-24.04` on GitHub-hosted runners).
Screenshot tests compare against snapshots taken on that OS; on another OS they
will report visual differences that aren't real.

### Usage

```yaml
- name: Run Penpot QA suite
  uses: penpot/penpotqa/.github/actions/run-penpotqa@<tag or commit>
  with:
    base-url: https://my-penpot.example.com
    tests: tests/tokens tests/components/variants # empty = everything
    grep: '2204|2205' # optional
```

GitHub downloads penpotqa at the ref after `@` (a tag, a commit, a branch or
`main`), and the tests come from that same ref. No checkout of penpotqa is
needed.

> **Security.** penpotqa's dependencies and tests run inside your job, with
> access to whatever that job has. **Pin a tag or commit** rather than `@main`,
> so changes to penpotqa only reach you when you update the ref, and **don't
> expose secrets or credentials to that job**: keep them out of its `env`, and
> give it a token with read-only permissions (`permissions: contents: read`).
> The action installs dependencies with `--ignore-scripts`, so no package
> install scripts run.

#### Inputs

| Input            | Required | Default               | Description                                                                                                         |
| ---------------- | -------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `base-url`       | yes      |                       | Penpot URL to test, e.g. `https://my-penpot.example.com`.                                                           |
| `url-label`      | no       | _(base-url)_          | Shown instead of `base-url` in the log and the run summary, e.g. `PRE` when the URL comes from a secret.            |
| `tests`          | no       | _(everything)_        | Space-separated folders and/or spec files, relative to the penpotqa root.                                           |
| `grep`           | no       |                       | Only run tests whose title matches this regular expression. Titles include the Qase ID, e.g. `(Qase ID: 2204)`.     |
| `repeat-each`    | no       | `1`                   | Run each test N times, useful to check whether a failure is flaky.                                                  |
| `workers`        | no       | _(config: 3)_         | Number of tests run in parallel.                                                                                    |
| `artifact-name`  | no       | `penpotqa-report`     | Name of the uploaded report. Set a unique one if the action runs more than once in the same workflow run.           |
| `reports-bucket` | no       | `kaleidos-qa-reports` | S3 bucket with the daily PRE reports that failures are compared with. penpotqa passes its `AWS_S3_BUCKET` variable. |

#### Outputs

| Output          | Description                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `passed`        | Number of tests that passed (flaky ones included).                                                                                |
| `failed`        | Number of tests that failed.                                                                                                      |
| `new-failures`  | Failed tests labelled 🔴 new: not failing on the latest daily PRE run and not known as flaky there.                               |
| `failures-file` | Path to a JSON file with the failed and flaky tests grouped by error, with their labels (empty when nothing failed or was flaky). |

The step fails when any test fails, like a normal test step.

## Choosing what to run

Tests live under [`tests/`](../../../tests), grouped by feature. Use the `tests`
and `grep` inputs. Some examples:

| You want to run…                 | `tests`                            | `grep`              |
| -------------------------------- | ---------------------------------- | ------------------- |
| Everything                       | _(empty)_                          |                     |
| One feature area                 | `tests/tokens`                     |                     |
| Several areas                    | `tests/tokens tests/components`    |                     |
| One spec file                    | `tests/login-signup/login.spec.ts` |                     |
| Specific Qase cases              | `tests/tokens`                     | `2204\|2205`        |
| Tests by title, across all areas | _(empty)_                          | `Transform ellipse` |

Running everything takes a few hours, so prefer the areas your change touches.
To find the right folder or spec, browse [`tests/`](../../../tests) or search for
the Qase ID.

The run stops before testing anything if a path doesn't exist, or if it points
to `tests/enterprise` (see below).

## What is always skipped

Some tests can't run on an arbitrary instance, so they never run here:

- **Tests tagged `@external`**: they need services a temporary environment
  doesn't have: reading real emails through Gmail (registration, invitations,
  password and email changes) or an account in a Custom SSO domain.
- **`tests/enterprise/`**: the Enterprise suite needs licenses, SSO and Stripe.
  It isn't part of the `chrome` project these runs use.

These tests still run in the daily regression on PRE.

Results are **not reported to Qase**, so runs from development branches don't
affect the QA dashboards.

## Reading the results

When the run finishes, you get:

1. **A summary on the run page**: passed, failed, flaky and skipped counts, the
   URL and Penpot version tested and the tests selected. When something failed
   or was flaky, a table labels each test, compared with the latest daily run
   on PRE: 🔴 new failure (probably your change), 🔵 also fails on PRE,
   🟠 known flaky (fails now and then on PRE) or 🟡 flaky (passed on retry).
   PRE runs another Penpot version, so a new failure can also come from code
   already in develop: the summary shows both versions and links the commits
   between them.
2. **An "Open the report" link** at the end of that summary (manual workflow
   only): the full Playwright report, opened directly in your browser with
   traces and videos. The link is public, like the daily reports, and
   works for 10 days.
3. **AI hints on the failures** (manual workflow only, when a test failed): a
   second job reads each group of failures with the spec and its page objects
   and suggests the likely cause (your change, the environment, a flaky test
   or a bug in the test) and what to check first, new failures first. It runs
   OpenCode read-only, costs roughly 30–100k tokens and can be turned off with
   the `ai_hints` input. The hints explain, they don't decide: the labels say
   whether a failure is new.
4. **The same report as an artifact**, as a fallback (`penpotqa-report-<run id>`
   from the manual workflow, kept for 7 days). Download it from the run page,
   unzip it and open it with:

   ```bash
   npx playwright show-report path/to/unzipped-report
   ```

   Opening `index.html` directly works for the list of results, but traces
   only load through `show-report`. penpotqa is a public repository, so
   anyone with a GitHub account can download its artifacts: the report shows
   the URL tested and the requests made, but no credentials beyond the
   short-lived demo accounts.

For each failed test the report has the error, the steps, a screenshot, a video
and a **trace**: a step-by-step recording of the page you can inspect like
browser devtools.

How to read a failure:

- **Failed**: failed in every attempt. Each failing test is retried twice, so
  this is unlikely to be a one-off.
- **Flaky**: failed and then passed on a retry. Usually not caused by your
  change; it doesn't fail the run.
- **Screenshot difference** (`toHaveScreenshot`): the report shows the
  expected image, the actual one and a diff. If the change in the UI is
  intended, ask the QA team to update the snapshots; don't change them from
  your branch.

If you aren't sure whether a failure comes from your change, ask the QA team:
if the same test also fails in the daily regression, it isn't your change.

## Running the same tests locally

With penpotqa cloned and installed (see [the main README](../../../README.md)),
this is what the action runs:

```bash
QASE_MODE=off BASE_URL=https://my-penpot.example.com LOGIN_PWD=any-value \
  npx playwright test --project=chrome --grep-invert @external tests/tokens
```

- `LOGIN_PWD` can be any value: a few tests only type it into forms.
- Screenshot tests only compare correctly on Ubuntu 24.04.

## For QA: maintaining this

- **Tag new tests that need external services** with `@external`, using
  Playwright's tag option so titles (and Qase IDs) don't change:

  ```ts
  yourAccountRegisterTest(
    qase([190], 'Change email to valid'),
    { tag: '@external' },
    async ({ page, name, email }) => {
      // ...
    },
  );
  ```

  That applies to any test that uses `registerTest`, `registerAndDemoUserTest`
  or `yourAccountRegisterTest`, reads email through `helpers/gmail`, or needs
  SSO, Stripe or the licenses manager. To list the tagged tests:
  `npx playwright test --project=chrome --list --grep @external`.

- **Where things live**: the action is [`action.yml`](action.yml), and the
  manual workflow _Manual Penpot Tests on any environment_ is
  [`playwright_any_env_manual.yml`](../../workflows/playwright_any_env_manual.yml).

- **Free-text inputs** (`tests`, `grep`) are passed to the action's script
  through environment variables, never interpolated into it, so they can't
  inject shell commands. Keep it that way when adding inputs.
