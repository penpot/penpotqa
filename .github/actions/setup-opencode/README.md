# Set up OpenCode

Installs the pinned [OpenCode](https://opencode.ai) CLI, puts `opencode` on the `PATH` and exports `OPENCODE_DIR`, a temporary folder for the run's files (prompts, answers, events). Used by [`opencode-agent.yml`](../../workflows/opencode-agent.yml) (PR reviews) and [`suggest-tests.yml`](../../workflows/suggest-tests.yml) (test suggestions for a Penpot PR).

## Usage

```yaml
jobs:
  ai:
    env:
      MODEL: opencode-go/${{ vars.OPENCODE_MODEL || 'deepseek-v4.1-flash' }}
      EFFORT: ${{ vars.OPENCODE_EFFORT || 'high' }}
      OPENCODE_CONFIG: .github/opencode/review.json # read-only: no edits, commands or URLs
      OPENCODE_DISABLE_AUTOUPDATE: 'true'
      OPENCODE_DISABLE_PROJECT_CONFIG: 'true'
    steps:
      - uses: actions/checkout@...
        with:
          sparse-checkout: |
            /.github/opencode/
            /.github/actions/setup-opencode/ # without it, the step can't find the action
          sparse-checkout-cone-mode: false
      - uses: ./.github/actions/setup-opencode
      - run: |
          opencode run --pure --model "$MODEL" --variant "$EFFORT" --format json \
            < "$OPENCODE_DIR/prompt.md" > "$OPENCODE_DIR/events"
        env:
          OPENCODE_GO_API_KEY: ${{ secrets.OPENCODE_GO_API_KEY }}
```

The action only installs the CLI. The model, the reasoning level, the config and the API key are set by the calling job, as above: both workflows use the same ones, so a change to the `OPENCODE_MODEL` or `OPENCODE_EFFORT` Actions variables applies to both.

## Things to know

- **Pinned version:** 1.19.5, the same V1 CLI as penpot/penpot. The `opencode-go` provider and `opencode run --pure` are known to work with it.
- **Checked by sha512** before it is unpacked, so a changed package fails the step instead of running.
- **To upgrade**, change the version and the checksum together in `action.yml`. The checksum is the package's `dist.integrity` (`npm view opencode-linux-x64@<version> dist.integrity`), which is base64: convert it to hex. Then run both workflows by hand from the branch before merging.
- **No inputs or outputs.** `OPENCODE_DIR` (`$RUNNER_TEMP/opencode`) is exported as an environment variable for the following steps; the CLI itself lives in its `bin/` folder.
