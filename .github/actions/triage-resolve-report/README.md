# Resolve the daily report to triage

Finds the daily regression run that the [Report triage](../../workflows/README.md#report-triage) should look at and downloads its results from S3. Used by `release-triage.yml`.

## Usage

The job sets `AWS_S3_BUCKET` (the `AWS_S3_BUCKET` repository variable) and configures AWS credentials first.

```yaml
- uses: aws-actions/configure-aws-credentials@v6 # needed first: it reads from S3
  with: ...
- id: report
  uses: ./.github/actions/triage-resolve-report
  with:
    report-run-id: ${{ inputs.report_run_id }} # empty = pick it automatically
    github-token: ${{ github.token }} # job needs `actions: read`
- if: steps.report.outputs.found == 'true'
  run: npx tsx scripts/triage.ts --results results.json --results results-enterprise.json ...
```

## How it picks the run

- With `report-run-id`: that run. If it has no report in S3 the step fails, because the id was given on purpose (usually a typo or an expired report).
- Without it: the newest **completed** run of `daily-workflow` on `main`, scheduled or launched by hand, whose `results.json` is in S3. The cron often starts hours late, so the team launches it by hand and both count. If a newer run is still running, the job summary warns that this triage uses the previous report.
- If no run has a report, `found` is `false`, the summary says so and the step **doesn't fail**: there is just nothing to triage yet.

## What it leaves behind

- `results.json`: the standard suite.
- `results-enterprise.json`: the enterprise suite, when that job uploaded one. Without it the summary warns, and the triage closes no task in that run (enterprise tasks would look fixed).
- A header in the job summary: `Triaging daily run #856 of 2026-12-11`, the app version and the report link.

## Inputs

| Input            | Required | Default                    | What it is                                                              |
| ---------------- | -------- | -------------------------- | ----------------------------------------------------------------------- |
| `report-run-id`  | no       | empty                      | Run id to triage. Empty = the newest daily run on `main` with a report. |
| `daily-workflow` | no       | `playwright_pre_daily.yml` | Workflow file of the daily run.                                         |
| `github-token`   | yes      |                            | Token to list the runs (`actions: read`).                               |

## Outputs

| Output                  | Example                                                            |
| ----------------------- | ------------------------------------------------------------------ |
| `found`                 | `true`, or `false` when there was no report                        |
| `run-id`                | `48765425570`                                                      |
| `run-number`            | `856` (what GitHub shows as Daily #856)                            |
| `run-date`              | `2026-12-11`                                                       |
| `app-version`           | `2.20.0-RC7-17-g6510146edf0` (empty if not recorded)               |
| `report-url`            | `https://kaleidos-qa-reports.s3.amazonaws.com/run-<id>/index.html` |
| `enterprise-report-url` | same with `run-<id>-enterprise`, empty without enterprise results  |

The links use the region-less S3 host on purpose: the regional one contains the `AWS_REGION` secret, and GitHub masks it in logs and summaries, which breaks the links.
