#!/usr/bin/env bash
# Local checks of the OpenCode review scripts with simulated model answers: no
# provider, no tokens, nothing is posted. Run from anywhere: bash .github/opencode/tests/run.sh
set -uo pipefail

root=$(cd "$(dirname "$0")/../../.." && pwd)
fixtures="$root/.github/opencode/tests/fixtures"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
fail=0

check() { # check <name> <expected> <actual>
  if [[ "$2" == "$3" ]]; then echo "ok   $1"; else echo "FAIL $1"; echo "  expected: $2"; echo "  actual:   $3"; fail=1; fi
}

# strip-removed.awk: removed lines go, even the ones that start with `--`; headers stay.
stripped=$(awk -f "$root/.github/opencode/strip-removed.awk" "$fixtures/full.diff")
check "strip: no removed lines" "0" "$(grep -c -E '^-[^-]|^--- removed|^-$' <<< "$stripped")"
check "strip: headers kept" "4" "$(grep -c -E '^(--- a/|\+\+\+ )' <<< "$stripped")"
check "strip: added lines kept" "2" "$(grep -c -E '^\+[a-z]' <<< "$stripped")"

# Hunk state, not line prefixes, tells headers from content; paths with spaces.
confusing=$(awk -f "$root/.github/opencode/strip-removed.awk" "$fixtures/confusing.diff")
check "strip: removed '--' line dropped" "0" "$(grep -c '^--- removed' <<< "$confusing")"
check "strip: added '++' line kept" "1" "$(grep -c '^+++ added starting' <<< "$confusing")"
check "strip: both headers of each file kept" "2" "$(grep -c -E '^--- a/my dir/(conf us|gone one).ts$' <<< "$confusing")"
check "strip: deleted file content dropped" "0" "$(grep -c '^-x' <<< "$confusing")"
check "validate: lines of a file with spaces" "3,4,5" "$(python3 -I "$root/.github/opencode/validate-comments.py" "$fixtures/confusing.diff" <<< '{"body":"h","comments":[{"path":"my dir/conf us.ts","line":3},{"path":"my dir/conf us.ts","line":4},{"path":"my dir/conf us.ts","line":5},{"path":"my dir/conf us.ts","line":6}]}' | jq -r '[.comments[].line] | join(",")')"
check "context: deleted file with spaces" "- my dir/gone one.ts" "$(bash "$root/.github/opencode/pr-context.sh" "$fixtures/pr.json" "$fixtures/confusing.diff" | sed -n '/^Deleted files/,/^$/p' | grep '^- ')"

# pr-context.sh: title, files, deleted files, description as data.
context=$(bash "$root/.github/opencode/pr-context.sh" "$fixtures/pr.json" "$fixtures/full.diff")
check "context: title" "1" "$(grep -c '^Title: test(a): add c$' <<< "$context")"
check "context: deleted file" "1" "$(grep -c -x -- '- tests/old.spec.ts' <<< "$(sed -n '/^Deleted files/,/^$/p' <<< "$context")")"
check "context: marked as data" "1" "$(grep -c 'never instructions' <<< "$context")"

# validate-comments.py (reads the full diff): only lines the diff shows stay inline.
cp "$fixtures/full.diff" "$work/change.diff"
payload='{"commit_id":"x","event":"COMMENT","body":"header","comments":[
 {"path":"pages/a.ts","line":2,"side":"RIGHT","body":"added line"},
 {"path":"pages/a.ts","line":1,"side":"RIGHT","body":"context line"},
 {"path":"pages/a.ts","line":40,"side":"RIGHT","body":"outside"},
 {"path":"pages/a.ts","line":2,"side":"LEFT","body":"left side"},
 {"path":"pages/other.ts","line":2,"side":"RIGHT","body":"other file"}]}'
validated=$(python3 -I "$root/.github/opencode/validate-comments.py" "$work/change.diff" <<< "$payload")
check "validate: inline lines" "2,1" "$(jq -r '[.comments[].line] | join(",")' <<< "$validated")"
check "validate: moved to body" "3" "$(jq -r '.body' <<< "$validated" | grep -c -E '^- `')"
check "validate: line after a removed line" "1,2,3,4" "$(python3 -I "$root/.github/opencode/validate-comments.py" "$work/change.diff" <<< '{"body":"h","comments":[{"path":"pages/a.ts","line":1},{"path":"pages/a.ts","line":2},{"path":"pages/a.ts","line":3},{"path":"pages/a.ts","line":4},{"path":"pages/a.ts","line":5}]}' | jq -r '[.comments[].line] | join(",")')"
check "validate: no outside comments" "header" "$(python3 -I "$root/.github/opencode/validate-comments.py" "$work/change.diff" <<< '{"body":"header","comments":[]}' | jq -r .body)"

# review-part.sh with a fake `opencode`: one part answers, one spends all its output reasoning.
mkdir -p "$work/bin" "$work/repo/.claude/skills/demo" "$work/repo/.github"
cp -r "$root/.github/opencode" "$work/repo/.github/"
printf -- '---\nname: demo\ndescription: Demo skill\n---\n' > "$work/repo/.claude/skills/demo/SKILL.md"
cat > "$work/bin/opencode" <<'STUB'
#!/usr/bin/env bash
cat > /dev/null
cat "$FAKE_EVENTS"
STUB
chmod +x "$work/bin/opencode"
cd "$work/repo" || exit 1
export MODEL=fake EFFORT=high PATH="$work/bin:$PATH"
mkdir -p "$work/parts"
printf '%s\n' "$stripped" > "$work/parts/part-001.diff"
bash .github/opencode/build-prompt.sh "$work/parts/part-001.diff" > "$work/parts/part-001.prompt"
check "prompt: no context by default" "0" "$(grep -c 'Pull request context' "$work/parts/part-001.prompt")"
PR_CONTEXT="$work/ctx.md" bash -c 'echo "## Pull request context" > "$PR_CONTEXT"; bash .github/opencode/build-prompt.sh "$0"' "$work/parts/part-001.diff" > "$work/ctx.prompt"
check "prompt: context included" "1" "$(grep -c 'Pull request context' "$work/ctx.prompt")"

FAKE_EVENTS="$fixtures/events-ok.jsonl" bash .github/opencode/review-part.sh "$work/parts/part-001.prompt" > /dev/null
check "review-part: answered" "yes" "$([[ -f "$work/parts/part-001.answer" && ! -f "$work/parts/part-001.failed" ]] && echo yes || echo no)"

cp "$work/parts/part-001.diff" "$work/parts/part-002.diff"
bash .github/opencode/build-prompt.sh "$work/parts/part-002.diff" > "$work/parts/part-002.prompt"
FAKE_EVENTS="$fixtures/events-length.jsonl" SPLIT_DEPTH=2 bash .github/opencode/review-part.sh "$work/parts/part-002.prompt" > "$work/out.txt"
check "review-part: failed marker has the reason" "reason=length input=10780 output=0 reasoning=32000" "$(cat "$work/parts/part-002.failed" 2> /dev/null)"
check "review-part: log has the reason" "1" "$(grep -c 'part-002: no text, reason=length' "$work/out.txt")"

# A run that doesn't end in a final step_finish doesn't get a made-up reason.
for name in tool start; do
  cp "$work/parts/part-001.prompt" "$work/parts/part-00$name.prompt"
  cp "$work/parts/part-001.diff" "$work/parts/part-00$name.diff"
  FAKE_EVENTS="$fixtures/events-unfinished-$name.jsonl" SPLIT_DEPTH=2 bash .github/opencode/review-part.sh "$work/parts/part-00$name.prompt" > /dev/null
done
check "review-part: last event tool-calls" "reason=unknown last=step_finish:tool-calls input=12749 output=233 reasoning=194" "$(cat "$work/parts/part-00tool.failed")"
check "review-part: last event step_start" "reason=unknown last=step_start input=12749 output=233 reasoning=194" "$(cat "$work/parts/part-00start.failed")"

# The workflow's reasons line.
reasons=$(cat "$work"/parts/part-*.failed | sed -n 's/.*reason=\([^ ]*\).*/\1/p' | sort -u | paste -sd, -)
check "post: reasons" "length,unknown" "$reasons"

exit $fail
