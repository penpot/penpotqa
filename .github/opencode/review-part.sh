#!/usr/bin/env bash
# Reviews one diff part: runs OpenCode on <part>.prompt and writes the model's
# answer to <part>.answer. With no answer (the model can spend its whole output
# budget reasoning), the part is split by hunks into parts of about half its
# size (two or three) and each one is reviewed the same way, at most twice
# (15 KB -> ~7 KB -> ~3.5 KB), so a model that never answers can't burn tokens
# for the whole step. A part that can't be split again and has no answer gets
# a <part>.failed marker. Every attempt's events go to <part>.events, so the
# token count includes the failed ones.
#
# Usage: review-part.sh <part>.prompt   (run from the repo root; needs MODEL and EFFORT)
set -uo pipefail

prompt="$1"
base="${prompt%.prompt}"
name=$(basename "$base")
depth="${SPLIT_DEPTH:-0}"

# Each part keeps its own OpenCode data, so parallel runs don't share a database.
export XDG_DATA_HOME="$base.data" XDG_STATE_HOME="$base.state" XDG_CACHE_HOME="$base.cache"

opencode run --pure --model "$MODEL" --variant "$EFFORT" --format json < "$prompt" \
  > "$base.events" || true
if jq -ers '[.[] | select(.type == "text") | .part.text] | last // error("no text")' \
  "$base.events" > "$base.answer" 2> /dev/null; then
  echo "$name: answered"
  exit 0
fi
rm -f "$base.answer"
# Print the start of each event to see why (tools, errors).
echo "$name: no text"
cut -c1-400 "$base.events"

size=$(wc -c < "$base.diff")
count=1
if (( depth < 2 )); then
  count=$(python3 -I .github/opencode/split-diff.py "$base.diff" "$base.halves" $(( (size + 1) / 2 )))
fi
if (( count < 2 )); then
  echo "$name: can't be split again, not reviewed"
  touch "$base.failed"
  exit 0
fi
echo "$name: split into $count parts"
for half in "$base.halves"/part-*.diff; do
  # Halves are named after their parent: part-003-001, part-003-002...
  child="$(dirname "$base")/$name-$(basename "$half" .diff | sed 's/^part-//')"
  mv "$half" "$child.diff"
  bash .github/opencode/build-prompt.sh "$child.diff" > "$child.prompt"
  SPLIT_DEPTH=$((depth + 1)) bash "$0" "$child.prompt"
done
exit 0
