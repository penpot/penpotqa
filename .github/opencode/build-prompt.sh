#!/usr/bin/env bash
# Prints the review prompt for one diff part: the fixed instructions, the PR
# context (when PR_CONTEXT points to a file), the name and description of every
# code skill (`metadata.scope: code` in its frontmatter), and the part's diff.
# Skills without that field, or with `scope: workflow`, are not part of the review.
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
  # Same frontmatter parsing as scripts/check-skills.sh: change both.
  scope=$(awk 'NR == 1 && /^---/ { in_fm = 1; next }
    in_fm && /^---/ { exit }
    in_fm && /^metadata:/ { in_md = 1; next }
    in_md && /^[^ ]/ { in_md = 0 }
    in_md && /^ +scope:/ { sub(/^ +scope: */, ""); sub(/[ \r]+$/, ""); print; exit }' "$skill")
  [[ "$scope" == code ]] || continue
  description=$(sed -n 's/^description: *//p' "$skill" | head -1)
  echo "- \`$skill\`: $description"
done
echo
echo '## Diff'
echo
cat "$1"
