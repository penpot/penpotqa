#!/usr/bin/env bash
# Prints the review prompt for one diff part: the fixed instructions, the PR
# context (when PR_CONTEXT points to a file), the name and description of every
# team skill, and the part's diff.
#
# Usage: build-prompt.sh <part>.diff > <part>.prompt   (run from the repo root)
set -euo pipefail

cat .github/opencode/review-prompt.md
if [[ -n "${PR_CONTEXT:-}" && -f "$PR_CONTEXT" ]]; then
  echo
  cat "$PR_CONTEXT"
fi
echo
echo '## Team skills'
echo
for skill in .claude/skills/*/SKILL.md; do
  description=$(sed -n 's/^description: *//p' "$skill" | head -1)
  echo "- \`$skill\`: $description"
done
echo
echo '## Diff'
echo
cat "$1"

