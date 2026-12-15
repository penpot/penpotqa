/**
 * Deterministic part of the AI triage (Taiga #3035): for each new cluster of
 * .triage/clusters.json (written by scripts/triage.ts), either decide it
 * without AI (environment failures and flaky tests) or collect the evidence
 * the model needs, so the prompt carries everything and the model needs no
 * tools:
 *
 * - the expected and received texts and the locators of the error;
 * - the Penpot UI files behind the locator's CSS-module classes;
 * - the en.po translation keys of those texts, at the Penpot commit tested;
 * - the commits of the range (clusters.json `changes`) that touched those
 *   files or en.po, with the diff lines that mention the keys, texts or classes;
 * - the matching lines of CHANGES.md and open penpot/penpot issues;
 * - the test block and the page object methods it calls.
 *
 * Reads GitHub with GITHUB_TOKEN (or GH_TOKEN) when set.
 */

import {
  calledMethods,
  codeAround,
  testBlock,
  TestBlock,
} from '../lib/code-snippet';

const PENPOT_REPO = 'penpot/penpot';
const MAX_UI_COMMITS = 20;
const MAX_PO_COMMITS = 6;
const PO_FILE = 'frontend/translations/en.po';
const MAX_MATCHED_COMMITS = 5;
const MAX_OTHER_COMMITS = 10;
const MAX_HUNK_CHARS = 2200;
const MAX_ERROR_CHARS = 1800;

export interface TestInput {
  testId: string;
  file: string;
  title: string;
  qaseId?: string;
  error: string;
  snippet: string;
  retries: number;
  flaky: boolean;
}

export interface ClusterInput {
  fingerprint: string;
  taskRefs: number[];
  errorSample: string;
  isSnapshotError: boolean;
  files: string[];
  tests: TestInput[];
}

export interface ChangesInput {
  reason: 'since-last-triage' | 'first-triage' | 'unchanged';
  base?: string;
  head?: string;
  compareUrl?: string;
  total?: number;
  commits?: Array<{ sha: string; title: string; pr?: number }>;
  files?: string[];
  truncated?: boolean;
}

export type Verdict = 'legit-change' | 'bug' | 'flaky' | 'env' | 'unknown';
export type Confidence = 'high' | 'medium' | 'low';

export interface RuleVerdict {
  verdict: Extract<Verdict, 'env' | 'flaky'>;
  confidence: Confidence;
  summary: string;
  evidence: string[];
}

// ---------- Pre-classification, no AI ----------

const ENV_PATTERNS: Array<[RegExp, string]> = [
  [
    /\b5\d\d\b[^\n]*(Bad Gateway|Service Unavailable|Gateway Time-?out|Internal Server Error)/i,
    'the server answered a 5xx error page',
  ],
  [
    /\bfailed: (429|5\d\d)\b/,
    'a Penpot API call of the test setup failed with a 429/5xx status',
  ],
  [
    /\b(ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)\b|socket hang up/,
    'the connection to the environment failed',
  ],
  [/net::ERR_[A-Z_]+/, 'the browser could not reach the environment'],
  [/Too Many Requests|rate limit|quota exceeded/i, 'a rate limit or quota was hit'],
  [/cloudflare|cf-ray/i, 'Cloudflare answered instead of Penpot'],
];

const SETUP_LOCATION =
  /(?:^|[\s(/])(helpers\/api\/|fixtures\.ts|tests\/enterprise\/fixtures\/)/;

/**
 * Environment failures and flaky tests, decided without AI. Undefined when the
 * cluster needs the model.
 * @param knownFlaky - Qase IDs of the known flaky tests (flaky-history.json).
 */
export function preClassify(
  cluster: ClusterInput,
  knownFlaky: Set<string> | undefined,
): RuleVerdict | undefined {
  const error = cluster.errorSample;
  for (const [pattern, why] of ENV_PATTERNS) {
    const match = error.match(pattern);
    if (!match) continue;
    const evidence = [`Error matches \`${match[0].slice(0, 80)}\`: ${why}.`];
    if (
      SETUP_LOCATION.test(error) ||
      cluster.tests.some((t) => SETUP_LOCATION.test(t.snippet))
    )
      evidence.push(
        'It fails in the test setup (API helper or fixture), before the test body runs.',
      );
    if (cluster.files.length > 1)
      evidence.push(`Same error in ${cluster.files.length} unrelated spec files.`);
    return {
      verdict: 'env',
      confidence: 'high',
      summary: `Environment failure: ${why}. Not caused by a Penpot change or by the tests.`,
      evidence,
    };
  }
  if (cluster.tests.length && cluster.tests.every((t) => t.flaky))
    return {
      verdict: 'flaky',
      confidence: 'high',
      summary: 'Every test of the cluster failed and then passed on retry.',
      evidence: cluster.tests.map(
        (t) => `${t.title}: passed on retry ${t.retries}.`,
      ),
    };
  const ids = cluster.tests.map((t) => t.qaseId);
  if (knownFlaky && ids.length && ids.every((id) => id && knownFlaky.has(id)))
    return {
      verdict: 'flaky',
      confidence: 'medium',
      summary:
        'Every test of the cluster is a known flaky test on PRE (flaky-history.json).',
      evidence: [
        `Qase ${[...new Set(ids)].join(', ')} failed and passed on PRE at least twice before.`,
      ],
    };
  return undefined;
}

/** Hints for the model that don't decide anything by themselves. */
export function signals(
  cluster: ClusterInput,
  changes: ChangesInput | null,
): string[] {
  const out: string[] = [];
  if (changes?.reason === 'unchanged')
    out.push(
      'Penpot did not change since the last triage: a Penpot change can not explain a new failure; a flaky test, the environment or a test change is more likely.',
    );
  if (changes?.reason === 'first-triage')
    out.push(
      'First triage of this release: the range covers every change since the previous release.',
    );
  const flaky = cluster.tests.filter((t) => t.flaky).length;
  if (flaky) out.push(`${flaky} of ${cluster.tests.length} tests passed on retry.`);
  else if (cluster.tests.length && cluster.tests.every((t) => t.retries > 0))
    out.push(
      `All ${cluster.tests.length} test(s) failed the same way on every retry (${Math.min(...cluster.tests.map((t) => t.retries)) + 1}+ attempts each): not a timing problem.`,
    );
  if (cluster.isSnapshotError)
    out.push(
      'Visual comparison failure: the evidence holds no image, judge by the changed UI files.',
    );
  return out;
}

// ---------- Error parsing ----------

function unquote(text: string): string {
  return text.trim().replace(/^(["'`])(.*)\1$/s, '$2');
}

export function errorTexts(error: string): { expected?: string; received?: string } {
  const expected = error.match(
    /^Expected(?: substring| string| pattern| value)?:\s+(.+)$/m,
  )?.[1];
  const received = error.match(/^Received(?: string| value)?:\s+(.+)$/m)?.[1];
  return {
    expected: expected ? unquote(expected) : undefined,
    received: received ? unquote(received) : undefined,
  };
}

export function locators(error: string): string[] {
  return [
    ...new Set(
      [...error.matchAll(/(?:Locator:|waiting for)\s+(.+)/g)].map((m) =>
        m[1].trim().slice(0, 300),
      ),
    ),
  ];
}

/** CSS-module classes (main_ui_dashboard_import__import-error-disclaimer). */
function cssModuleClasses(text: string): Array<{ module: string; name: string }> {
  return [...text.matchAll(/\b((?:main|app)_[a-z0-9_]+?)__([a-z0-9-]+)/g)].map(
    (m) => ({
      module: m[1],
      name: m[2],
    }),
  );
}

/**
 * Penpot UI files behind the CSS-module classes of the locators. The module
 * name is the file path with / turned into _, so a file whose name has a _ is
 * found through the changed files of the range.
 */
export function uiFiles(error: string, changedFiles: string[]): string[] {
  const out = new Set<string>();
  const flat = (path: string) => path.replace(/[/-]/g, '_');
  for (const { module } of cssModuleClasses(error)) {
    const guess = `frontend/src/app/${module.replace(/_/g, '/')}`;
    out.add(`${guess}.cljs`);
    out.add(`${guess}.scss`);
    for (const file of changedFiles)
      if (
        /\.(cljs|scss)$/.test(file) &&
        flat(file.replace(/\.(cljs|scss)$/, '')) ===
          flat(`frontend/src/app/${module}`)
      )
        out.add(file);
  }
  return [...out];
}

/** The part of `a` that differs from `b` (common prefix and suffix cut). */
function differingPart(a: string, b: string): string {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  // Back to word boundaries, so "We couldn't verify" isn't cut mid-word.
  while (start > 0 && /\w/.test(a[start - 1])) start--;
  return a.slice(start, a.length - end).trim();
}

// ---------- GitHub ----------

function headers(accept = 'application/vnd.github+json'): Record<string, string> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  return {
    'Accept': accept,
    'User-Agent': 'qa-triage-ai',
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

export const notes: string[] = [];

async function gh<T>(path: string): Promise<T | undefined> {
  try {
    const res = await fetch(`https://api.github.com/${path}`, {
      headers: headers(),
    });
    if (res.ok) return (await res.json()) as T;
    notes.push(`GitHub ${res.status} on ${path.split('?')[0]}`);
  } catch (error) {
    notes.push(`GitHub error on ${path.split('?')[0]}: ${(error as Error).message}`);
  }
  return undefined;
}

const rawCache = new Map<string, Promise<string | undefined>>();

function rawFile(sha: string, path: string): Promise<string | undefined> {
  const key = `${sha}:${path}`;
  if (!rawCache.has(key))
    rawCache.set(
      key,
      fetch(`https://raw.githubusercontent.com/${PENPOT_REPO}/${sha}/${path}`)
        .then((res) => (res.ok ? res.text() : undefined))
        .catch(() => undefined),
    );
  return rawCache.get(key)!;
}

const shaCache = new Map<string, Promise<string | undefined>>();

/** Full sha of a short sha or tag of penpot/penpot. */
export function fullSha(ref: string): Promise<string | undefined> {
  if (!shaCache.has(ref))
    shaCache.set(
      ref,
      gh<{ sha: string }>(`repos/${PENPOT_REPO}/commits/${ref}`).then((c) => c?.sha),
    );
  return shaCache.get(ref)!;
}

// ---------- Translations ----------

interface PoEntry {
  key: string;
  text: string;
}

const poCache = new Map<string, Promise<PoEntry[]>>();

function normalizeText(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ');
}

function parsePo(po: string): PoEntry[] {
  const out: PoEntry[] = [];
  const unescape = (s: string) =>
    s.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
  for (const block of po.split(/\n\s*\n/)) {
    const key = block.match(/^msgid "(.*)"$/m)?.[1];
    const textMatch = block.match(/^msgstr "(.*)"((?:\n".*")*)/m);
    if (!key || !textMatch) continue;
    const text = unescape(
      textMatch[1] +
        textMatch[2]
          .split('\n')
          .map((l) => l.replace(/^"|"$/g, ''))
          .join(''),
    );
    if (text) out.push({ key: unescape(key), text: normalizeText(text) });
  }
  return out;
}

function enPo(sha: string): Promise<PoEntry[]> {
  if (!poCache.has(sha))
    poCache.set(
      sha,
      rawFile(sha, 'frontend/translations/en.po').then((po) =>
        po ? parsePo(po) : [],
      ),
    );
  return poCache.get(sha)!;
}

export interface TranslationMatch {
  key: string;
  text: string;
  side: 'expected' | 'received' | 'both';
}

/** en.po entries whose text is inside the expected or the received text. */
export function translationMatches(
  entries: PoEntry[],
  texts: { expected?: string; received?: string },
): TranslationMatch[] {
  const expected = normalizeText(texts.expected ?? '');
  const received = normalizeText(texts.received ?? '');
  const out: TranslationMatch[] = [];
  for (const { key, text } of entries) {
    if (text.length < 10) continue;
    const inExpected = expected.includes(text);
    const inReceived = received.includes(text);
    if (!inExpected && !inReceived) continue;
    out.push({
      key,
      text,
      side: inExpected && inReceived ? 'both' : inExpected ? 'expected' : 'received',
    });
  }
  // The texts that differ first, longest first: they are what changed.
  return out
    .sort(
      (a, b) =>
        Number(a.side === 'both') - Number(b.side === 'both') ||
        b.text.length - a.text.length,
    )
    .slice(0, 6);
}

// ---------- Commits ----------

export interface CommitEvidence {
  sha: string;
  title: string;
  pr?: number;
  files: string[];
  matches: string[];
  hunks: string;
  score: number;
}

/**
 * The diff hunks of a commit that mention a term, in a changed line or in a
 * context line next to real changes. Lines removed and added unchanged (moved
 * or re-indented code) don't count as changes and aren't shown. Terms found in
 * changed lines weigh more in the score. A term listed in `onlyIn` counts
 * only in those files (a CSS-module class only means something in its module).
 */
function matchingHunks(
  files: Array<{ filename: string; patch?: string }>,
  terms: string[],
  onlyIn: Map<string, Set<string>>,
): { matches: string[]; hunks: string; score: number } {
  const matches = new Set<string>();
  const parts: string[] = [];
  let score = 0;
  for (const file of files) {
    if (!file.patch) continue;
    const fileTerms = terms.filter(
      (term) => !onlyIn.has(term) || onlyIn.get(term)!.has(file.filename),
    );
    const hits = (line: string) =>
      fileTerms.filter((term) => normalizeText(line).includes(term));
    const all = file.patch.split('\n');
    const removed = new Set(
      all.filter((l) => l.startsWith('-')).map((l) => l.slice(1).trim()),
    );
    const moved = new Set(
      all
        .filter((l) => l.startsWith('+'))
        .map((l) => l.slice(1).trim())
        .filter((l) => removed.has(l)),
    );
    const isChange = (line: string) =>
      /^[+-]/.test(line) &&
      line.slice(1).trim() !== '' &&
      !moved.has(line.slice(1).trim());
    const out: string[] = [];
    for (const hunk of file.patch.split(/\n(?=@@)/)) {
      const lines = hunk.split('\n').filter((l) => !l.startsWith('@@'));
      const changed = lines
        .map((l, i) => (isChange(l) ? i : -1))
        .filter((i) => i !== -1);
      if (!changed.length) continue;
      const keep = new Set<number>();
      let hunkScore = 0;
      lines.forEach((line, i) => {
        const found = hits(line);
        if (!found.length) return;
        found.forEach((term) => matches.add(term));
        if (changed.includes(i)) {
          hunkScore += 2 * found.length;
          for (
            let j = Math.max(0, i - 2);
            j <= Math.min(lines.length - 1, i + 2);
            j++
          )
            keep.add(j);
        } else {
          hunkScore += found.length;
          keep.add(i);
        }
      });
      if (!hunkScore) continue;
      // A term only in context: show the real changes of the hunk next to it.
      if (![...keep].some((i) => changed.includes(i)))
        changed.slice(0, 12).forEach((i) => keep.add(i));
      score += hunkScore;
      const kept = [...keep]
        .filter((i) => !/^[+-]/.test(lines[i]) || isChange(lines[i]))
        .sort((a, b) => a - b);
      kept.forEach((index, n) => {
        if (n && index !== kept[n - 1] + 1) out.push('…');
        out.push(lines[index].slice(0, 200));
      });
      out.push('…');
    }
    if (out.length) parts.push([`--- ${file.filename}`, ...out].join('\n'));
  }
  const hunks = parts.join('\n');
  return {
    matches: [...matches],
    hunks:
      hunks.length > MAX_HUNK_CHARS
        ? `${hunks.slice(0, MAX_HUNK_CHARS)}\n… (cut)`
        : hunks,
    score,
  };
}

async function commitsTouching(
  headSha: string,
  files: string[],
  inRange: Map<string, { sha: string; title: string; pr?: number }>,
): Promise<Map<string, Set<string>>> {
  const touched = new Map<string, Set<string>>();
  for (const file of files) {
    const list = await gh<Array<{ sha: string }>>(
      `repos/${PENPOT_REPO}/commits?sha=${headSha}&path=${encodeURIComponent(file)}&per_page=100`,
    );
    for (const { sha } of list ?? []) {
      if (!inRange.has(sha)) continue;
      touched.set(sha, (touched.get(sha) ?? new Set()).add(file));
    }
  }
  return touched;
}

// ---------- CHANGES.md and issues ----------

const STOP_WORDS = new Set(
  'a an and the to of in on for from with via into when should can is are be it its by as at or not no new valid check click right icon options button test file files user'.split(
    ' ',
  ),
);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\(qase id:[^)]*\)/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

async function changelogLines(
  headSha: string,
  base: string | undefined,
  terms: string[],
): Promise<string[]> {
  const text = await rawFile(headSha, 'CHANGES.md');
  if (!text || !terms.length) return [];
  const lines = text.split('\n');
  const escaped = base?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stop = escaped
    ? lines.findIndex((l) => new RegExp(`^##\\s.*\\b${escaped}\\b`).test(l))
    : -1;
  const section = lines.slice(0, stop === -1 ? 400 : stop);
  const pattern = new RegExp(
    `\\b(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'i',
  );
  return section
    .filter((l) => /^\s*[-*]/.test(l) && pattern.test(l))
    .map((l) => l.trim().slice(0, 220))
    .slice(0, 8);
}

async function openIssues(
  terms: string[],
): Promise<Array<{ number: number; title: string; url: string }>> {
  if (!terms.length) return [];
  const q = encodeURIComponent(
    `repo:${PENPOT_REPO} is:issue is:open ${terms.slice(0, 3).join(' ')}`,
  );
  const res = await gh<{
    items?: Array<{ number: number; title: string; html_url: string }>;
  }>(`search/issues?q=${q}&per_page=5`);
  return (res?.items ?? []).map((i) => ({
    number: i.number,
    title: i.title,
    url: i.html_url,
  }));
}

// ---------- Everything together ----------

export interface Evidence {
  texts: {
    expected?: string;
    received?: string;
    expectedDiff?: string;
    receivedDiff?: string;
  };
  locators: string[];
  uiFiles: string[];
  translations: TranslationMatch[];
  matchedCommits: CommitEvidence[];
  otherCommits: CommitEvidence[];
  commitsChecked: number;
  changelog: string[];
  issues: Array<{ number: number; title: string; url: string }>;
  issueQuery: string[];
  code: TestBlock[];
  signals: string[];
}

/**
 * Collects the evidence of a cluster.
 * @param codeRef - penpotqa commit to read the test code from (empty: working tree).
 */
export async function collectEvidence(
  cluster: ClusterInput,
  changes: ChangesInput | null,
  codeRef = '',
): Promise<Evidence> {
  const error = cluster.errorSample;
  const texts = errorTexts(error);
  const expectedDiff =
    texts.expected && texts.received
      ? differingPart(texts.expected, texts.received)
      : undefined;
  const receivedDiff =
    texts.expected && texts.received
      ? differingPart(texts.received, texts.expected)
      : undefined;
  const files = uiFiles(error, changes?.files ?? []);

  const headSha = changes?.head ? await fullSha(changes.head) : undefined;
  const translations = headSha ? translationMatches(await enPo(headSha), texts) : [];

  const classNames = [...new Set(cssModuleClasses(error).map((c) => c.name))].filter(
    (n) => n.length >= 8,
  );
  const keyTails = translations
    .filter((t) => t.side !== 'both')
    .map((t) => t.key.split('.').pop() ?? '')
    .filter((tail) => tail.length >= 8);
  // What each term is, so the model can weigh a match: a CSS class alone
  // usually means a style change.
  const termKinds = new Map<string, string>();
  for (const t of translations) termKinds.set(t.key, 'translation key');
  for (const tail of keyTails)
    if (!termKinds.has(tail)) termKinds.set(tail, 'translation key');
  for (const name of classNames)
    if (!termKinds.has(name)) termKinds.set(name, 'CSS class');
  for (const text of [expectedDiff, receivedDiff])
    if (text && text.length >= 12) termKinds.set(normalizeText(text), 'text');
  const terms = [...termKinds.keys()];
  const onlyIn = new Map(classNames.map((name) => [name, new Set(files)]));

  const inRange = new Map((changes?.commits ?? []).map((c) => [c.sha, c]));
  const candidateFiles = [
    ...files,
    ...(translations.some((t) => t.side !== 'both') ? [PO_FILE] : []),
  ];
  const touched =
    headSha && inRange.size
      ? await commitsTouching(headSha, candidateFiles, inRange)
      : new Map();

  // Translation updates are frequent and rarely the cause: the commits that only
  // touched en.po get their own cap, and are listed only when their diff matches.
  const entries = [...touched.entries()] as Array<[string, Set<string>]>;
  const poOnly = (files: Set<string>) => files.size === 1 && files.has(PO_FILE);
  const ordered = [
    ...entries.filter(([, f]) => !poOnly(f)).slice(0, MAX_UI_COMMITS),
    ...entries.filter(([, f]) => poOnly(f)).slice(0, MAX_PO_COMMITS),
  ];
  const checked: CommitEvidence[] = [];
  for (const [sha, touchedFiles] of ordered) {
    const info = inRange.get(sha)!;
    const detail = terms.length
      ? await gh<{ files?: Array<{ filename: string; patch?: string }> }>(
          `repos/${PENPOT_REPO}/commits/${sha}`,
        )
      : undefined;
    const { matches, hunks, score } = matchingHunks(
      detail?.files ?? [],
      terms,
      onlyIn,
    );
    checked.push({
      sha: sha.slice(0, 10),
      title: info.title,
      pr: info.pr,
      files: [...touchedFiles],
      matches: matches.map((term) => `${term} (${termKinds.get(term)})`),
      hunks,
      score,
    });
  }

  const area = [
    ...new Set([
      ...files.map((f) =>
        f
          .split('/')
          .pop()!
          .replace(/\.(cljs|scss)$/, '')
          .replace(/s$/, ''),
      ),
      ...cluster.tests.flatMap((t) => words(t.title)),
    ]),
  ].filter((w) => w.length > 3);
  const issueQuery = words(cluster.tests[0]?.title ?? '').slice(0, 3);

  const code: TestBlock[] = [];
  const matcher = error.match(/expect\([^)]*\)\.(?:not\.)?(\w+)/)?.[1];
  for (const test of cluster.tests.slice(0, 2)) {
    const block = testBlock(`tests/${test.file}`, test.title, { ref: codeRef });
    if (!block || code.some((c) => c.code === block.code)) continue;
    code.push(block);
    for (const method of calledMethods(block.code, {
      ref: codeRef,
      maxMethods: 1,
      prefer: matcher ? new RegExp(`\\.${matcher}\\(`) : undefined,
    }))
      if (!code.some((c) => c.path === method.path && c.line === method.line))
        code.push(method);
  }
  const location = (
    error +
    '\n' +
    cluster.tests.map((t) => t.snippet).join('\n')
  ).match(/((?:pages|tests|helpers)\/[\w./-]+\.(?:ts|js)|fixtures\.ts):(\d+)/);
  if (location) {
    const around = codeAround(location[1], Number(location[2]), {
      before: 4,
      after: 2,
      ref: codeRef,
    });
    if (around)
      code.push({ path: location[1], line: Number(location[2]), code: around });
  }

  return {
    texts: { ...texts, expectedDiff, receivedDiff },
    locators: locators(error),
    uiFiles: files,
    translations,
    matchedCommits: checked
      .filter((c) => c.matches.length)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_MATCHED_COMMITS),
    otherCommits: checked
      .filter(
        (c) =>
          !c.matches.length && !(c.files.length === 1 && c.files[0] === PO_FILE),
      )
      .slice(0, MAX_OTHER_COMMITS),
    commitsChecked: checked.length,
    changelog: headSha ? await changelogLines(headSha, changes?.base, area) : [],
    issues: await openIssues(issueQuery),
    issueQuery,
    code,
    signals: signals(cluster, changes),
  };
}

export { MAX_ERROR_CHARS };
