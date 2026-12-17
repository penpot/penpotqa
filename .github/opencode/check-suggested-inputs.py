"""Checks the workflow inputs that the suggest-tests model returns.

Reads the model's answer (Markdown) from argv[1]. Its last ```json block holds
the suggested inputs, {"tests": [...], "grep": "..."}. Writes:

- argv[2]: the answer without that block;
- argv[3]: the checked inputs as JSON, also used for the job outputs:
    {"valid": bool, "reason": str, "tests": [...], "grep": str,
     "narrowed": bool, "dropped": [{"path": str, "reason": str}]}
- argv[4]: the same inputs as Markdown for the run summary: the workflow
  inputs, the local command and what was left out.

A path is kept when it only has the characters [A-Za-z0-9_./-], has no . or
.. parts (Playwright reads paths as regexes, so tests/. would match the whole
suite), starts with tests/, isn't under tests/enterprise/ (not part of the
chrome project) and exists inside tests/ as a folder or a .spec.ts/.spec.js
file, symlinks resolved. `valid` is false when there is no block or no path
is left: an empty `tests` input runs the whole suite, so a bad suggestion must
never turn into an empty one. `narrowed` is false when the suggested grep was
dropped, so the paths would run more tests than suggested. Paths and grep are
shown in a command devs paste into a terminal, so both only keep shell-safe
characters.

Usage: check-suggested-inputs.py <answer.md> <answer-clean.md> <inputs.json> <inputs.md>
"""

import json
import re
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path

BLOCK = re.compile(r'```[ \t]*json[ \t]*\n?(.*?)```', re.DOTALL | re.IGNORECASE)
SPEC = re.compile(r'\.spec\.(ts|js)$')
SAFE_PATH = re.compile(r'^[A-Za-z0-9_./-]+$')
SAFE_GREP = re.compile(r'^[\w |().*+?:,\[\]-]+$')
SAFE_GREP_CHARS = 'letters, digits, spaces and | ( ) . * + ? : , [ ] -'
MAX_GREP = 200
TESTS_ROOT = Path('tests').resolve()


@dataclass
class Inputs:
    valid: bool = False
    reason: str = ''
    tests: list[str] = field(default_factory=list)
    grep: str = ''
    narrowed: bool = True
    dropped: list[dict[str, str]] = field(default_factory=list)

    def drop(self, path: str, reason: str) -> None:
        self.dropped.append({'path': path, 'reason': reason})


def check_path(raw: str) -> tuple[str, str | None]:
    path = raw.strip().removeprefix('./').rstrip('/')
    if not SAFE_PATH.match(path):
        return path, 'has characters that are not allowed in a path'
    if any(part in ('.', '..') for part in path.split('/')):
        return path, 'has . or .. in it: write the path without them'
    if path == 'tests':
        return path, 'the whole suite: pick folders or specs'
    if not path.startswith('tests/'):
        return path, 'not under tests/'
    if path == 'tests/enterprise' or path.startswith('tests/enterprise/'):
        return path, 'tests/enterprise is not part of the chrome project'
    target = Path(path).resolve()
    if not target.is_relative_to(TESTS_ROOT):
        return path, 'points outside tests/'
    if target.is_dir():
        return path, None
    if target.is_file():
        return path, None if SPEC.search(path) else 'not a spec file'
    return path, 'does not exist'


def check_grep(raw: object) -> tuple[str, str | None]:
    if raw is None or raw == '':
        return '', None
    if not isinstance(raw, str):
        return '', 'not text'
    grep = raw.strip()
    if len(grep) > MAX_GREP:
        return '', f'longer than {MAX_GREP} characters'
    if not SAFE_GREP.match(grep):
        return '', f'has characters that are not allowed (only {SAFE_GREP_CHARS})'
    try:
        re.compile(grep)
    except re.error:
        return '', 'not a valid regex'
    return grep, None


def check(data: object) -> Inputs:
    inputs = Inputs()
    if not isinstance(data, dict):
        inputs.reason = 'the inputs block is not a JSON object'
        return inputs
    tests = data.get('tests', [])
    if isinstance(tests, str):
        tests = tests.split()
    for raw in tests if isinstance(tests, list) else []:
        if not isinstance(raw, str) or not raw.strip():
            continue
        path, reason = check_path(raw)
        if reason:
            inputs.drop(path, reason)
        elif path not in inputs.tests:
            inputs.tests.append(path)
    grep, reason = check_grep(data.get('grep'))
    inputs.grep = grep
    if reason:
        inputs.drop('grep', reason)
        inputs.narrowed = False
    inputs.valid = bool(inputs.tests)
    if not inputs.valid:
        inputs.reason = 'no suggested path is valid'
    return inputs


def code(text: str) -> str:
    return '`' + text.replace('`', "'") + '`'


def render(inputs: Inputs) -> str:
    lines = []
    if inputs.valid:
        tests = ' '.join(inputs.tests)
        grep_arg = f' -g "{inputs.grep}"' if inputs.grep else ''
        lines += [
            '**Workflow inputs** (paths checked) for _Manual Penpot Tests on any environment_:',
            '',
            "- base_url: your environment's URL",
            f'- tests: {code(tests)}',
            f'- grep: {code(inputs.grep) if inputs.grep else "(empty)"}',
            '',
            '**Or locally**, with penpotqa cloned and installed:',
            '',
            '```bash',
            'QASE_MODE=off BASE_URL=<url> LOGIN_PWD=any-value \\',
            f'  npx playwright test --project=chrome --grep-invert @external {tests}{grep_arg}',
            '```',
        ]
    else:
        lines.append(
            f'⚠️ **No inputs to run**: {inputs.reason}. '
            "Don't leave `tests` empty, as that runs the whole suite: pick the "
            'folders or specs from the table above by hand, or ask the QA team.'
        )
    if inputs.dropped:
        lines += ['', '⚠️ Left out of the inputs:', '']
        lines += [f'- {code(item["path"])}: {item["reason"]}' for item in inputs.dropped]
    if not inputs.narrowed and inputs.valid:
        lines += ['', 'Without the grep, these paths run all their tests, not only the suggested ones.']
    return '\n'.join(lines) + '\n'


def main() -> None:
    answer_path, clean_path, json_path, md_path = map(Path, sys.argv[1:5])
    answer = answer_path.read_text(encoding='utf-8')
    blocks = list(BLOCK.finditer(answer))
    if blocks:
        last = blocks[-1]
        clean = (answer[: last.start()] + answer[last.end() :]).rstrip() + '\n'
        try:
            inputs = check(json.loads(last.group(1)))
        except json.JSONDecodeError:
            inputs = Inputs(reason='the inputs block is not valid JSON')
    else:
        clean = answer
        inputs = Inputs(reason='the answer has no inputs block')

    clean_path.write_text(clean, encoding='utf-8')
    json_path.write_text(json.dumps(asdict(inputs), indent=2), encoding='utf-8')
    md_path.write_text(render(inputs), encoding='utf-8')
    print(
        f'valid={inputs.valid} narrowed={inputs.narrowed} tests={len(inputs.tests)} '
        f'dropped={len(inputs.dropped)} {inputs.reason}'
    )


if __name__ == '__main__':
    main()
