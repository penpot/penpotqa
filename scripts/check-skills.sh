#!/usr/bin/env bash
# Every skill in .claude/skills needs `metadata.scope` (`code` or `workflow`) in
# its frontmatter and a row with the same scope in .claude/skills/README.md: the
# OpenCode review (.github/opencode/build-prompt.sh) picks its skills by scope.
# Reads the staged copies (the git index), so it checks what the commit will hold.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
readme=$(git show :.claude/skills/README.md)
errors=0

while IFS= read -r skill; do
  name=$(basename "$(dirname "$skill")")
  # Same frontmatter parsing as .github/opencode/build-prompt.sh: change both.
  scope=$(git show ":$skill" | awk 'NR == 1 && /^---/ { in_fm = 1; next }
    in_fm && /^---/ { exit }
    in_fm && /^metadata:/ { in_md = 1; next }
    in_md && /^[^ ]/ { in_md = 0 }
    in_md && /^ +scope:/ { sub(/^ +scope: */, ""); sub(/[ \r]+$/, ""); print; exit }')

  if [[ "$scope" != code && "$scope" != workflow ]]; then
    echo "✗ $name: add 'scope: code' or 'scope: workflow' under 'metadata:' in the frontmatter of SKILL.md"
    errors=$((errors + 1))
    continue
  fi

  row=$(grep -F "[\`$name\`]($name/SKILL.md)" <<<"$readme" || true)
  row_scope=$(awk -F'|' '{ gsub(/[ `]/, "", $(NF - 1)); print $(NF - 1) }' <<<"$row")
  if [[ -z "$row" ]]; then
    echo "✗ $name: add its row to the table in .claude/skills/README.md"
    errors=$((errors + 1))
  elif [[ "$row_scope" != "$scope" ]]; then
    echo "✗ $name: its README row must say \`$scope\` in the Scope column"
    errors=$((errors + 1))
  fi
done < <(git ls-files '.claude/skills/*/SKILL.md')

if ((errors > 0)); then
  echo "Stage the fixes (git add) and commit again. See 'Adding a skill' in .claude/skills/README.md."
  exit 1
fi
