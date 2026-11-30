"""Split a PR diff into parts of at most MAX_BYTES, for one review call each.

Each part holds whole hunks. A file that doesn't fit in the current part goes
on in the next one, with its header (`diff --git`, `---`, `+++`) repeated so the
model knows the path and can count lines from the `@@` headers. A single hunk
bigger than MAX_BYTES gets a part of its own.

Usage: split-diff.py <diff> <out dir>. Writes <out dir>/part-NNN.diff and
prints the number of parts.
"""

import sys
from pathlib import Path

MAX_BYTES = 15_000


def units(diff: str):
    """Yields (file header, hunk) pairs, in order."""
    header, hunk = [], []
    for line in diff.splitlines(keepends=True):
        if line.startswith('diff --git '):
            if hunk:
                yield ''.join(header), ''.join(hunk)
            header, hunk = [line], []
        elif line.startswith('@@'):
            if hunk:
                yield ''.join(header), ''.join(hunk)
            hunk = [line]
        elif hunk:
            hunk.append(line)
        else:
            header.append(line)
    if hunk:
        yield ''.join(header), ''.join(hunk)


def main(diff_path: str, out_dir: str):
    diff = Path(diff_path).read_text()
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)

    parts, current, current_header = [], '', None
    for header, hunk in units(diff):
        piece = hunk if header == current_header else header + hunk
        if current and len(current.encode()) + len(piece.encode()) > MAX_BYTES:
            parts.append(current)
            current, piece = '', header + hunk
        current += piece
        current_header = header
    if current:
        parts.append(current)

    for index, part in enumerate(parts, start=1):
        (out / f'part-{index:03d}.diff').write_text(part)
    print(len(parts))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
