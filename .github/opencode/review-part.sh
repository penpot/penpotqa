#!/usr/bin/env bash
# Reviews one diff part: runs OpenCode on <part>.prompt and writes the model's
# answer to <part>.answer. With no answer (the model can spend its whole output
# budget reasoning), it tries once more. Every attempt's events are appended to
# <part>.events, so the token count includes the failed ones.
#
# Usage: review-part.sh <part>.prompt   (needs MODEL and EFFORT)
set -uo pipefail

prompt="$1"
base="${prompt%.prompt}"
name=$(basename "$base")

# Each part keeps its own OpenCode data, so parallel runs don't share a database.
export XDG_DATA_HOME="$base.data" XDG_STATE_HOME="$base.state" XDG_CACHE_HOME="$base.cache"

for attempt in 1 2; do
  opencode run --pure --model "$MODEL" --variant "$EFFORT" --format json < "$prompt" \
    > "$base.attempt" || true
  cat "$base.attempt" >> "$base.events"
  if jq -ers '[.[] | select(.type == "text") | .part.text] | last // error("no text")' \
    "$base.attempt" > "$base.answer" 2> /dev/null; then
    echo "$name: answered (attempt $attempt)"
    exit 0
  fi
  rm -f "$base.answer"
  # Print the start of each event to see why (tools, errors).
  echo "$name: no text (attempt $attempt)"
  cut -c1-400 "$base.attempt"
done
exit 0
