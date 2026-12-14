# Triage state

Pulls, resets or pushes the per-release state of the [Report triage](../../workflows/README.md#report-triage). Used by `release-triage.yml`.

The state (`.triage/state.json`) remembers which failure clusters of a release already have a Taiga task, the release story and how many runs each cluster has failed or passed. That is what makes re-running the triage safe: it only files new clusters and closes resolved ones. There is one file per release tag in S3: `s3://kaleidos-qa-reports/triage/state-release-<tag>.json`.

## Usage

AWS credentials must be configured first.

```yaml
- uses: ./.github/actions/triage-state
  with:
    mode: pull # then reset (optional), run the triage, push
    release-tag: ${{ inputs.release_tag }}
```

| Mode    | What it does                                                                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pull`  | Downloads the state. On the first triage of a release there is none, and the triage starts empty.                                                                                    |
| `reset` | Deletes the release story in Taiga (its id is in the state) and then the local state, so every failure is new. Needs the `taiga-*` inputs. If the delete fails, it logs and goes on. |
| `push`  | Uploads the state. Run it with `if: always()` so tasks created before a failure aren't filed again next time. A dry run leaves no state, and nothing is pushed.                      |

## Inputs

| Input            | Required    | What it is                        |
| ---------------- | ----------- | --------------------------------- |
| `mode`           | yes         | `pull`, `reset` or `push`         |
| `release-tag`    | yes         | Release tag, e.g. `2.18`          |
| `taiga-url`      | for `reset` | Taiga API URL                     |
| `taiga-username` | for `reset` | Taiga user that deletes the story |
| `taiga-password` | for `reset` | Its password                      |
