# AI triage of the new clusters

Classifies the new clusters of a [Report triage](../../workflows/README.md#report-triage) run with OpenCode and writes each verdict on its Taiga tasks. Used by `release-triage.yml` when its `ai` input is ticked (the default), after `scripts/triage.ts`.

## Usage

The job sets `AWS_S3_BUCKET`, configures AWS credentials and runs `scripts/triage.ts` first, which writes `.triage/clusters.json` with the Taiga task refs.

```yaml
- if: ${{ !cancelled() && steps.clusters.outputs.count > 0 }} # skip it when there is no new cluster
  continue-on-error: true # the tasks are already in Taiga
  uses: ./.github/actions/triage-ai
  with:
    max-clusters: ${{ inputs.max_clusters }}
    github-token: ${{ github.token }} # job needs `actions: read`
  env:
    OPENCODE_GO_API_KEY: ${{ secrets.OPENCODE_GO_API_KEY }}
    TAIGA_URL: ${{ secrets.TAIGA_URL }}
    TAIGA_USERNAME: ${{ secrets.TAIGA_USERNAME }}
    TAIGA_PASSWORD: ${{ secrets.TAIGA_PASSWORD }}
    TAIGA_PROJECT: ${{ vars.TAIGA_PROJECT }}
    TAIGA_PUBLIC_URL: ${{ vars.TAIGA_PUBLIC_URL }}
    MATTERMOST_WEBHOOK_URL: ${{ secrets.MATTERMOST_GH_ACTIONS_WEBHOOK }}
    MATTERMOST_CHANNEL: qa-triage
```

## What it does

1. Installs OpenCode with [`setup-opencode`](../setup-opencode/README.md).
2. Runs `scripts/triage-ai/classify.ts --runner opencode` on up to `max-clusters` new clusters. Flaky and environment failures are decided by rules, without AI. The test code is read from the commit the daily run used. How to run it by hand: [`scripts/triage-ai/README.md`](../../../scripts/triage-ai/README.md).
3. Runs `scripts/triage-ai/publish.ts`: puts the verdict at the top of each task's description (above the error and the tests) and tags the task `ai:bug`, `ai:known-issue`, `ai:legit-change`, `ai:flaky`, `ai:env` or `ai:unknown`, plus `needs-human` when it is unknown or low confidence. One block per cluster: a task several clusters share (`group_by: file` or `folder`) gets one each. Running it again replaces that cluster's block and keeps the others. The same blocks go to the job summary.
4. Posts one short notice to Mattermost (`scripts/triage-ai/notify.ts`), also when the AI step failed: `:robot: AI analysis finished` (or `failed`), the release story, the count per verdict and how many tasks couldn't be updated, if any. The verdicts themselves stay in Taiga.
5. Saves the verdicts to `triage/verdicts-release-<tag>-run-<id>.json` in the reports bucket.
6. Keeps the prompts and the model's answers as the `triage-ai` artifact (7 days, the repo maximum), to check why it answered what it did.

## Inputs

| Input          | Required | Default               | What it is                                                    |
| -------------- | -------- | --------------------- | ------------------------------------------------------------- |
| `max-clusters` | no       | `3`                   | Most clusters to classify. The rest are listed as omitted.    |
| `model`        | no       | `deepseek-v4.1-flash` | OpenCode Go model, without the `opencode-go/` prefix.         |
| `effort`       | no       | `high`                | Reasoning effort.                                             |
| `github-token` | yes      |                       | Reads Penpot's commits and issues and the daily run's commit. |

## Good to know

- The model gets no tools: all the evidence is in the prompt (`scripts/triage-ai/opencode.json` denies every permission).
- The verdict can be wrong. The block says so, and a person decides what to do with the task.
- Enterprise clusters only get penpot-nitrate commits with a token that can read that private repo; with `github.token` they get Penpot's commits and a note.
