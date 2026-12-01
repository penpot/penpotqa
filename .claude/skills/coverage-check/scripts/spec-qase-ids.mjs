#!/usr/bin/env node
// Lists every Qase case ID linked from the specs, one row per ID:
//   <id>\t<file>:<line>\t<test title>\t<flags>
// flags: "skip"/"fixme" when the test itself is marked so (fixture-level
// skips, e.g. in tests/enterprise/fixtures, are not detected).
// Usage: node spec-qase-ids.mjs [dir=tests] [id ...]   (ids filter the output)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [dir = 'tests', ...wanted] = process.argv.slice(2);
const filter = new Set(wanted.map(String));

function* specs(d) {
  if (!statSync(d).isDirectory()) {
    yield d;
    return;
  }
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) yield* specs(p);
    else if (/\.spec\.(ts|js)$/.test(name)) yield p;
  }
}

const call = /qase\(\s*(\[[^\]]*\]|\d+)\s*,\s*(['"`])((?:\\.|(?!\2)[\s\S])*)\2/g;

for (const file of specs(dir)) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(call)) {
    const line = src.slice(0, m.index).split('\n').length;
    const before = src.slice(Math.max(0, m.index - 120), m.index);
    const flag = before.match(/\.(skip|fixme)\(\s*$/)?.[1] ?? '';
    const title = m[3].replace(/\s+/g, ' ').trim();
    // A variable instead of literal IDs (parametrised tests) prints as
    // "dynamic": read the file to resolve the IDs.
    for (const id of m[1].match(/\d+/g) ?? ['dynamic']) {
      if (filter.size && !filter.has(id)) continue;
      console.log([id, `${file}:${line}`, title, flag].join('\t'));
    }
  }
}
