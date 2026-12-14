#!/bin/bash
# Called by action.yml, which sets GH_TOKEN, REPORT_RUN_ID, DAILY_WORKFLOW and DAILY_URL; AWS_S3_BUCKET comes from the job.
set -eo pipefail

S3="s3://${AWS_S3_BUCKET:?AWS_S3_BUCKET is not set (repository variable)}"
# Region-less host: GitHub masks the AWS_REGION secret in the regional one.
REPORTS="https://$AWS_S3_BUCKET.s3.amazonaws.com"
if [ -n "$REPORT_RUN_ID" ]; then
  if ! aws s3 cp "$S3/run-$REPORT_RUN_ID/results.json" results.json; then
    echo "::error::No results.json in S3 for run $REPORT_RUN_ID. Double-check the id at $DAILY_URL, or its report may have expired."
    exit 1
  fi
  RUN_ID="$REPORT_RUN_ID"
  read -r RUN_NUMBER RUN_DATE < <(gh run view "$RUN_ID" --json number,createdAt --jq '"\(.number) \(.createdAt[:10])"')
else
  # Manual runs count too: the cron starts hours late, so the team launches it by hand.
  RUNS=$(gh run list --workflow "$DAILY_WORKFLOW" --branch main --limit 30 \
    --json databaseId,number,createdAt,event,status \
    --jq '[.[] | select(.event == "schedule" or .event == "workflow_dispatch")]')
  CANDIDATES=$(jq -r '.[] | select(.status == "completed") | "\(.databaseId) \(.number) \(.createdAt)"' <<<"$RUNS")
  RUN_ID=""
  while read -r CANDIDATE NUMBER CREATED; do
    [ -n "$CANDIDATE" ] || continue
    if aws s3 cp "$S3/run-$CANDIDATE/results.json" results.json 2>/dev/null; then
      RUN_ID="$CANDIDATE"
      RUN_NUMBER="$NUMBER"
      RUN_DATE="${CREATED:0:10}"
      break
    fi
    echo "Run $CANDIDATE has no report in S3 (expired, or failed before upload). Trying the next one."
  done <<<"$CANDIDATES"
  if [ -z "$RUN_ID" ]; then
    {
      echo "### :information_source: No daily report to triage"
      echo "No completed daily run on main has a report in S3, so nothing was triaged and Taiga is unchanged. Pick a run at $DAILY_URL and pass its id in report_run_id, or wait for the next daily run."
    } >> "$GITHUB_STEP_SUMMARY"
    echo "found=false" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  NEWER=$(jq --arg c "$CREATED" '[.[] | select(.status != "completed" and .createdAt > $c)] | length' <<<"$RUNS")
  if [ "$NEWER" -gt 0 ]; then
    {
      echo "### :warning: A newer daily run is still running"
      echo "This triage uses the previous report. Run it again when the newer run at $DAILY_URL has finished."
    } >> "$GITHUB_STEP_SUMMARY"
  fi
fi

ENTERPRISE_REPORT_URL=""
if aws s3 cp "$S3/run-$RUN_ID-enterprise/results.json" results-enterprise.json 2>/dev/null; then
  ENTERPRISE_REPORT_URL="$REPORTS/run-$RUN_ID-enterprise/index.html"
else
  {
    echo "### :warning: No enterprise results for this run"
    echo "Only the standard suite is triaged, and no task is auto-closed in this run: without the enterprise results, its tasks would look fixed."
  } >> "$GITHUB_STEP_SUMMARY"
fi

APP_VERSION=$(aws s3 cp "$S3/run-$RUN_ID/app-version.txt" - 2>/dev/null || echo "")
REPORT_URL="$REPORTS/run-$RUN_ID/index.html"
{
  echo "### Triaging daily run [#$RUN_NUMBER](https://github.com/$GITHUB_REPOSITORY/actions/runs/$RUN_ID) of $RUN_DATE"
  echo "App version: \`${APP_VERSION:-not recorded}\` · [report]($REPORT_URL)"
} >> "$GITHUB_STEP_SUMMARY"
{
  echo "found=true"
  echo "run_id=$RUN_ID"
  echo "run_number=$RUN_NUMBER"
  echo "run_date=$RUN_DATE"
  echo "app_version=$APP_VERSION"
  echo "report_url=$REPORT_URL"
  echo "enterprise_report_url=$ENTERPRISE_REPORT_URL"
} >> "$GITHUB_OUTPUT"
