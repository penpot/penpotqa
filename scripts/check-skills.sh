#!/usr/bin/env bash
# Every skill in .claude/skills needs `scope: code` or `scope: workflow` in its
# frontmatter and a row with the same scope in .claude/skills/README.md: the
# OpenCode review (.github/opencode/build-prompt.sh) picks its skills by scope.
set -euo pipefail

dir="$(git rev-parse --show-toplevel)/.claude/skills"
readme="$dir/README.md"
errors=0

for skill in "$dir"/*/SKILL.md; do
  name=$(basename "$(dirname "$skill")")
  scope=$(awk 'NR == 1 && /^---/ { in_fm = 1; next }
    in_fm && /^---/ { exit }
    in_fm && /^scope:/ { sub(/^scope: */, ""); sub(/[ \r]+$/, ""); print; exit }' "$skill")

  if [[ "$scope" != code && "$scope" != workflow ]]; then
    echo "✗ $name: add 'scope: code' or 'scope: workflow' to the frontmatter of SKILL.md"
    errors=$((errors + 1))
    continue
  fi

  row=$(grep -F "[\`$name\`]($name/SKILL.md)" "$readme" || true)
  if [[ -z "$row" ]]; then
    echo "✗ $name: add its row to the table in .claude/skills/README.md"
    errors=$((errors + 1))
  elif [[ "$row" != *"\`$scope\`"* ]]; then
    echo "✗ $name: its README row must say \`$scope\` in the Scope column"
    errors=$((errors + 1))
  fi
done

if ((errors > 0)); then
  echo "See 'Adding a skill' in .claude/skills/README.md."
  exit 1
fi
