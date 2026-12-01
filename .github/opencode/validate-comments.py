"""Moves the review comments that don't point at a line of the diff to the body.

GitHub rejects the whole review when one inline comment points at a line that
isn't in the diff. Reads the review payload (JSON) from stdin and the full PR
diff as argv[1], and writes the payload to stdout with those comments
listed in `body` instead. A comment is valid when its path is in the diff, its
side is RIGHT and its line is an added or context line of the new file.

Usage: validate-comments.py <full.diff> < payload.json > payload.json
"""

import json
import re
import sys
from pathlib import Path

HUNK = re.compile(r'^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@')


def diff_lines(diff: str) -> dict:
    """Maps each path to the set of new-file lines the diff shows.

    Headers are told from content by the hunk's line counts, so a removed line
    `-- x` or an added line `++ x` is never taken for a file header.
    """
    lines, path, current, old, new = {}, None, 0, 0, 0
    for line in diff.splitlines():
        if old > 0 or new > 0:
            if line.startswith('\\'):
                continue
            if line.startswith('-'):
                old -= 1
            else:
                if line.startswith('+'):
                    new -= 1
                else:
                    old -= 1
                    new -= 1
                if path:
                    lines[path].add(current)
                current += 1
        elif line.startswith('diff --git '):
            path = None
        elif line.startswith('+++ '):
            name = line[4:].split('\t')[0]
            path = name[2:] if name.startswith('b/') else None
            if path:
                lines.setdefault(path, set())
        elif match := HUNK.match(line):
            old = int(match.group(1) or 1) if match.group(1) != '0' else 0
            current = int(match.group(2))
            new = int(match.group(3) or 1) if match.group(3) != '0' else 0
    return lines


def main(diff_path: str):
    payload = json.load(sys.stdin)
    shown = diff_lines(Path(diff_path).read_text())
    inline, outside = [], []
    for comment in payload.get('comments', []):
        line = comment.get('line')
        ok = (
            comment.get('side', 'RIGHT') == 'RIGHT'
            and isinstance(line, int)
            and line in shown.get(comment.get('path'), set())
        )
        (inline if ok else outside).append(comment)
    payload['comments'] = inline
    if outside:
        items = '\n'.join(
            f"- `{c.get('path')}:{c.get('line')}`: {c.get('body')}" for c in outside
        )
        payload['body'] += (
            f"\n\n{len(outside)} comment(s) point outside the diff, "
            f"so they are listed here instead of inline:\n\n{items}"
        )
    json.dump(payload, sys.stdout)


if __name__ == '__main__':
    main(sys.argv[1])
