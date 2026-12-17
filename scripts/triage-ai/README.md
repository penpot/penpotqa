# AI triage of the new clusters

`classify.ts` gives each new failure cluster of a [Report triage](../../.github/workflows/README.md#report-triage) run a verdict: `legit-change`, `bug`, `flaky`, `env` or `unknown`, with its confidence and evidence.

In CI, Report triage runs it through the [`triage-ai`](../../.github/actions/triage-ai/README.md) action, which also puts each verdict on its Taiga tasks (`publish.ts`) and tells the QA Triage channel (`notify.ts`). This README is about running `classify.ts` by hand.

## Input

`.triage/clusters.json`, written by `scripts/triage.ts` (also with `DRY_RUN=1`): the new clusters with their error, tests, files and Taiga task refs, plus the Penpot commits in the range.

## Running it

From the repo root, after `scripts/triage.ts`:

```bash
npx tsx scripts/triage-ai/classify.ts \
  --clusters .triage/clusters.json \
  --out .triage/verdicts.json \
  --runner claude
```

| Runner     | What it needs                                                                                                             | Use                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `none`     | Nothing (the default)                                                                                                     | Writes the prompts only, without spending tokens |
| `claude`   | The `claude` CLI, signed in. `--model` defaults to `sonnet`                                                               | Local runs                                       |
| `opencode` | The `opencode` CLI, `OPENCODE_GO_API_KEY`, and the model in `--model` or `MODEL` (e.g. `opencode-go/deepseek-v4.1-flash`) | CI, or local runs with the same model as CI      |

Other options: `--effort` (default `high`), `--max-clusters` (default `10`, the rest are listed as omitted) and `--code-ref <sha>` (reads the test code from that penpotqa commit, the one the daily ran with, instead of the working tree).

Optional environment:

- `GITHUB_TOKEN` or `GH_TOKEN`: Penpot's commits, diffs and issues come from the GitHub API, which allows only 60 requests an hour without a token.
- `AWS_S3_BUCKET`: the reports bucket, for the flaky history (read over public HTTPS, no AWS credentials). Without it, known flaky tests go to the model instead of being decided by rule.

## Output

- `--out` (`.triage/verdicts.json`): one verdict per cluster, with `source`: `rule` (flaky and environment failures, decided without AI), `ai`, `none` or `error` (the answer couldn't be used; the summary says why).
- `ai/` next to `--out`: per cluster, the prompt sent (`<fingerprint>.prompt.md`) and the model's raw answer (`<fingerprint>.answer.txt`).
- The log: one line per verdict, with prompt size, tokens and cost when the runner reports them.

## Good to know

- The model gets no tools: all the evidence is in the prompt (`opencode.json` denies every permission, and `claude` runs from an empty folder).
- The answer is checked against `verdict.schema.json`. A `legit-change` that doesn't cite a commit from the evidence becomes `unknown`.
- What the model is told, and what past triages taught us, is in `prompt.md`.
