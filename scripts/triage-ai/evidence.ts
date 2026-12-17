/**
 * Deterministic part of the AI triage (Taiga #3035): for each new cluster of
 * .triage/clusters.json (written by scripts/triage.ts), either decide it
 * without AI (environment failures and flaky tests) or collect the evidence
 * the model needs, so the prompt carries everything and the model needs no
 * tools:
 *
 * - the expected and received texts and the locators of the error;
 * - the Penpot UI files behind the locator's CSS-module classes, test ids and
 *   translation keys;
 * - the en.po translation keys of those texts, at the Penpot commit tested;
 * - the commits of the range (clusters.json `changes`) that touched those
 *   files or en.po, with the diff lines that mention the keys, texts or classes;
 * - the matching lines of CHANGES.md and open penpot/penpot issues;
 * - the test block and the page object methods it calls.
 *
 * Reads GitHub with GITHUB_TOKEN (or GH_TOKEN) when set.
 */

import { execFileSync } from 'node:child_process';
import {
  calledMethods,
  codeAround,
  testBlock,
  TestBlock,
} from '../lib/code-snippet';

const PENPOT_REPO = 'penpot/penpot';
const PENPOTQA_REPO = 'penpot/penpotqa';
const NITRATE_REPO = 'penpot/penpot-nitrate';
const MAX_UI_COMMITS = 20;
const MAX_PO_COMMITS = 6;
const PO_FILE = 'frontend/translations/en.po';
const MAX_MATCHED_COMMITS = 5;
const MAX_OTHER_COMMITS = 10;
const MAX_HUNK_CHARS = 2200;
export const MAX_ERROR_CHARS = 1800;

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

/** Error patterns of environment failures; `setupOnly` ones count only in the test setup. */
const ENV_PATTERNS: Array<[RegExp, string, { setupOnly?: boolean }?]> = [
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
  [
    /Test clock advancement underway/,
    "Stripe's test clock was still advancing, so the subscription could not be changed",
  ],
  // Penpotqa #983: the demo account API calls timed out when PRE was under load.
  [
    /apiRequestContext\.\w+: (Timeout|Request timed out|Request context disposed)/,
    'a Penpot API call of the test setup timed out',
    { setupOnly: true },
  ],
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
  const inSetup =
    SETUP_LOCATION.test(error) ||
    cluster.tests.some((t) => SETUP_LOCATION.test(t.snippet));
  for (const [pattern, why, options] of ENV_PATTERNS) {
    const match = error.match(pattern);
    if (!match || (options?.setupOnly && !inSetup)) continue;
    const evidence = [`Error matches \`${match[0].slice(0, 80)}\`: ${why}.`];
    if (inSetup)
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
  // A known flaky test that fails on every attempt isn't behaving as a flaky
  // test (penpot/penpot#13084 broke one): only a retry that passed decides it
  // here; otherwise the history goes to the model as a hint.
  if (
    knownFlaky &&
    allKnownFlaky(cluster, knownFlaky) &&
    cluster.tests.some((t) => t.flaky)
  )
    return {
      verdict: 'flaky',
      confidence: 'medium',
      summary:
        'The tests are known flaky tests on PRE (flaky-history.json), and some passed on retry.',
      evidence: [
        `Qase ${[...new Set(cluster.tests.map((t) => t.qaseId))].join(', ')} failed and passed on PRE at least twice before.`,
      ],
    };
  return undefined;
}

function allKnownFlaky(cluster: ClusterInput, knownFlaky: Set<string>): boolean {
  const ids = cluster.tests.map((t) => t.qaseId);
  return !!ids.length && ids.every((id) => id && knownFlaky.has(id));
}

/**
 * Error shapes seen in the flaky and legit-change fixes of penpotqa (2.20):
 * hints for the model, never a verdict.
 */
const ERROR_HINTS: Array<[RegExp, string]> = [
  [
    /identity provider'?s? login page|auth0\.com/i,
    'The SSO login ended on the identity provider page. In 2.19 this came back three times and went away on its own (the provider, not Penpot), but a Penpot SSO change can do the same: check SSO commits in the range.',
  ],
  [
    /intercepts pointer events/,
    'Another element covered the click target (a tooltip, overlay or animation). Penpotqa #972: a tooltip that stayed open after a right click covered the context menu. Usually fixed in the test.',
  ],
  [
    /element is not stable|element was detached|not attached to the DOM/,
    'The element moved or was re-rendered during the action: usually a timing problem in the test.',
  ],
  [
    /clipboard|paste/i,
    'Copy and paste involved: Penpot writes the clipboard asynchronously, and acting before the selection or the clipboard is ready is a known timing problem (penpotqa #1054).',
  ],
  [
    /strict mode violation/,
    'The locator now matches more than one element: Penpot added a similar element (another button with the same name, a tooltip with the same text). Usually a legit change that needs a more precise locator.',
  ],
  [
    /getByTitle\(|\[title[\^*$]?=|svg\[class[^\]]*icon|svg\.icon-|\[class\*=/,
    'The locator relies on a title attribute, an icon class or a partial CSS class. UI refactors (the design-system migration of 2.20 moved titles to aria-label with a tooltip, and replaced svg.icon-* icons) break these locators without changing what the user sees: look for refactor or design-system commits in the area.',
  ],
  [
    /waitForEvent|waiting for event "(filechooser|download|popup)"/,
    'The test waits for a browser event (file chooser, download, popup). In the 2.18 and 2.19 triages these failed when the event came late or before the test listened for it, and passed on other runs: usually flaky, unless a commit changed that button.',
  ],
  [
    /expected at least \d+ messages?, but got \d+/,
    'The test polls the test inbox for an email. In 2.18 these failed when the email arrived late and passed in debug mode: usually flaky, unless a commit changed that email or when it is sent.',
  ],
  [
    /waitForResponse|waitForRequest|\/api\/[\w/-]+/,
    'The test waits for a backend request. Penpot sometimes moves work to the browser (2.20 exports with the WebGL renderer no longer call /api/export/jobs, penpotqa #990): look for commits that change where the action runs.',
  ],
];

/** Hints for the model that don't decide anything by themselves. */
function signals(
  cluster: ClusterInput,
  changes: ChangesInput | null,
  knownFlaky?: Set<string>,
): string[] {
  const out: string[] = [];
  if (knownFlaky && allKnownFlaky(cluster, knownFlaky))
    out.push(
      'These tests are known flaky tests on PRE (they failed and passed before), but this time they failed on every attempt: a real change or bug is still possible.',
    );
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
      `All ${cluster.tests.length} test(s) failed the same way on every retry (${Math.min(...cluster.tests.map((t) => t.retries)) + 1}+ attempts each): not an intermittent problem.`,
    );
  for (const [pattern, hint] of ERROR_HINTS)
    if (pattern.test(cluster.errorSample)) out.push(hint);
  if (cluster.isSnapshotError) {
    out.push(
      'Visual comparison failure: the evidence holds no image, judge by the changed UI files.',
    );
    const pixels = cluster.errorSample.match(/(\d+) pixels \(ratio ([\d.]+)/);
    const size = cluster.errorSample.match(
      /Expected an image (\d+)px by (\d+)px, received (\d+)px by (\d+)px/,
    );
    if (size)
      out.push(
        `The screenshot changed size (${size[1]}x${size[2]} → ${size[3]}x${size[4]}): an element was added, removed or resized.`,
      );
    else if (pixels)
      out.push(
        Number(pixels[1]) < 1000
          ? `Only ${pixels[1]} pixels differ: in the 2.18-2.20 triages no confirmed bug had under 1,000; small diffs were Penpot style tweaks or unstable renders.`
          : `${pixels[1]} pixels differ (ratio ${pixels[2]}).`,
      );
  }
  return out;
}

// ---------- Error parsing ----------

function unquote(text: string): string {
  return text.trim().replace(/^(["'`])(.*)\1$/s, '$2');
}

function errorTexts(error: string): { expected?: string; received?: string } {
  const expected = error.match(
    /^Expected(?: substring| string| pattern| value)?:\s+(.+)$/m,
  )?.[1];
  const received = error.match(/^Received(?: string| value)?:\s+(.+)$/m)?.[1];
  return {
    expected: expected ? unquote(expected) : undefined,
    received: received ? unquote(received) : undefined,
  };
}

function locators(error: string): string[] {
  return [
    ...new Set(
      [...error.matchAll(/(?:Locator:|waiting for)\s+(.+)/g)].map((m) =>
        m[1].trim().slice(0, 300),
      ),
    ),
  ];
}

/**
 * The names and texts a locator looks for: getByRole name, getByText,
 * getByTitle, getByLabel, getByPlaceholder, hasText and [title="…"].
 */
function locatorTexts(error: string): string[] {
  const patterns = [
    /name:\s*(['"`])(.+?)\1/g,
    /getBy(?:Text|Title|Label|Placeholder|AltText)\(\s*(['"`])(.+?)\1/g,
    /hasText:\s*(['"`])(.+?)\1/g,
    /\[(?:title|aria-label)[\^*$]?=\s*(["'])(.+?)\1\]/g,
  ];
  const out = new Set<string>();
  for (const line of locators(error))
    for (const pattern of patterns)
      for (const match of line.matchAll(pattern))
        if (match[2].trim().length >= 3) out.add(match[2].trim());
  return [...out].slice(0, 6);
}

/** The data-testid values a locator looks for: getByTestId and [data-testid="…"]. */
function testIds(error: string): string[] {
  const out = new Set<string>();
  for (const line of locators(error))
    for (const match of line.matchAll(
      /getByTestId\(\s*(['"`])(.+?)\1|\[data-testid[\^*$]?=\s*(["'])(.+?)\3\]/g,
    ))
      out.add((match[2] ?? match[4]).trim());
  return [...out].slice(0, 4);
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
function uiFiles(error: string, changedFiles: string[]): string[] {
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

/**
 * Reads a GitHub list page by page (100 each, at most 10 pages).
 * @param path - API path with its query, without page or per_page.
 * @param more - Whether the next page is worth asking for, given the last one.
 * @returns Every item read.
 */
async function ghAll<T>(
  path: string,
  more: (page: T[]) => boolean = () => true,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 10; page++) {
    const list = await gh<T[]>(`${path}&per_page=100&page=${page}`);
    all.push(...(list ?? []));
    if (!list || list.length < 100 || !more(list)) break;
  }
  return all;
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
function fullSha(ref: string): Promise<string | undefined> {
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
      rawFile(sha, PO_FILE).then((po) => (po ? parsePo(po) : [])),
    );
  return poCache.get(sha)!;
}

export interface TranslationMatch {
  key: string;
  /** Text at the version tested, or at the base if the key was removed. */
  text: string;
  side: 'expected' | 'received' | 'both' | 'locator';
  /** How the key changed in the range (unknown without the base en.po). */
  status: 'unchanged' | 'changed' | 'added' | 'removed' | 'unknown';
  /** Text at the base, when it changed. */
  before?: string;
}

/**
 * en.po entries whose text, at the version tested or at the base of the range,
 * is inside the expected or the received text, or is the name a locator looks
 * for. A text that only exists at the base means the test still looks for an
 * old text.
 */
function translationMatches(
  head: PoEntry[],
  base: PoEntry[] | undefined,
  texts: { expected?: string; received?: string },
  locatorTexts: string[],
): TranslationMatch[] {
  const expected = normalizeText(texts.expected ?? '');
  const received = normalizeText(texts.received ?? '');
  const wanted = locatorTexts.map((t) => normalizeText(t).toLowerCase());
  const headMap = new Map(head.map((e) => [e.key, e.text]));
  const baseMap = new Map((base ?? []).map((e) => [e.key, e.text]));
  const out: TranslationMatch[] = [];
  const perLocatorText = new Map<string, number>();
  for (const key of new Set([...headMap.keys(), ...baseMap.keys()])) {
    const after = headMap.get(key);
    const before = baseMap.get(key);
    const candidates = [after, before].filter((t): t is string => !!t);
    const inExpected = candidates.some(
      (t) => t.length >= 10 && expected.includes(t),
    );
    const inReceived = candidates.some(
      (t) => t.length >= 10 && received.includes(t),
    );
    const locatorText = wanted.find((w) =>
      candidates.some((t) => t.toLowerCase() === w),
    );
    if (!inExpected && !inReceived && !locatorText) continue;
    if (!inExpected && !inReceived && locatorText) {
      // A short name (Create, Close) is the text of many keys: keep a few.
      const seen = perLocatorText.get(locatorText) ?? 0;
      if (seen >= 3) continue;
      perLocatorText.set(locatorText, seen + 1);
    }
    const status: TranslationMatch['status'] = !base
      ? 'unknown'
      : before === undefined
        ? 'added'
        : after === undefined
          ? 'removed'
          : before === after
            ? 'unchanged'
            : 'changed';
    out.push({
      key,
      text: after ?? before!,
      side:
        inExpected && inReceived
          ? 'both'
          : inExpected
            ? 'expected'
            : inReceived
              ? 'received'
              : 'locator',
      status,
      ...(status === 'changed' && { before }),
    });
  }
  // What changed in the range first, then the texts that differ, longest first.
  const changed = (m: TranslationMatch) =>
    m.status === 'changed' || m.status === 'removed' || m.status === 'added' ? 0 : 1;
  return out
    .sort(
      (a, b) =>
        changed(a) - changed(b) ||
        Number(a.side === 'both') - Number(b.side === 'both') ||
        b.text.length - a.text.length,
    )
    .slice(0, 8);
}

// ---------- Commits ----------

export interface CommitEvidence {
  /** Set for penpot-nitrate commits; Penpot's otherwise. */
  repo?: string;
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
    // Newest first and the range ends at headSha: once a page has no commit
    // of the range, the older ones won't either (a busy en.po has thousands).
    const list = await ghAll<{ sha: string }>(
      `repos/${PENPOT_REPO}/commits?sha=${headSha}&path=${encodeURIComponent(file)}`,
      (page) => page.some(({ sha }) => inRange.has(sha)),
    );
    for (const { sha } of list) {
      if (!inRange.has(sha)) continue;
      touched.set(sha, (touched.get(sha) ?? new Set()).add(file));
    }
  }
  return touched;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  const escaped = base && escapeRegExp(base);
  const stop = escaped
    ? lines.findIndex((l) => new RegExp(`^##\\s.*\\b${escaped}\\b`).test(l))
    : -1;
  const section = lines.slice(0, stop === -1 ? 400 : stop);
  const pattern = new RegExp(`\\b(${terms.map(escapeRegExp).join('|')})`, 'i');
  return section
    .filter((l) => /^\s*[-*]/.test(l) && pattern.test(l))
    .map((l) => l.trim().slice(0, 220))
    .slice(0, 8);
}

async function openIssues(
  terms: string[],
  withNitrate = false,
): Promise<Array<{ number: number; title: string; url: string; repo: string }>> {
  if (!terms.length) return [];
  const repos = withNitrate
    ? `repo:${PENPOT_REPO} repo:${NITRATE_REPO}`
    : `repo:${PENPOT_REPO}`;
  const q = encodeURIComponent(
    `${repos} is:issue is:open ${terms.slice(0, 3).join(' ')}`,
  );
  const res = await gh<{
    items?: Array<{ number: number; title: string; html_url: string }>;
  }>(`search/issues?q=${q}&per_page=5`);
  return (res?.items ?? []).map((i) => ({
    number: i.number,
    title: i.title,
    url: i.html_url,
    repo: i.html_url.split('/')[4],
  }));
}

// ---------- penpot-nitrate (enterprise) ----------

let nitrateCache:
  | Promise<
      | {
          base: string;
          head: string;
          commits: Array<{ sha: string; title: string; pr?: number }>;
        }
      | undefined
    >
  | undefined;

/**
 * The penpot-nitrate commits of the version tested: nitrate is released with
 * Penpot's version tags, so the range goes from the previous release tag to the
 * tag of the version tested (2.20.0-RC6-12-g<sha> → 2.20.0-RC6).
 */
function nitrateRange(appVersion: string | undefined) {
  nitrateCache ??= (async () => {
    const head = appVersion?.replace(/-\d+-g[0-9a-f]+$/i, '');
    const current = head
      ?.match(/^(\d+)\.(\d+)\.(\d+)/)
      ?.slice(1)
      .map(Number);
    if (!head || !current) return undefined;
    const tags = await gh<Array<{ name: string }>>(
      `repos/${NITRATE_REPO}/tags?per_page=100`,
    );
    const compare = (a: number[], b: number[]) =>
      a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    // The previous release: the highest X.Y.Z tag below the version tested.
    const base = (tags ?? [])
      .map((t) => ({
        name: t.name,
        v: t.name
          .match(/^(\d+)\.(\d+)\.(\d+)$/)
          ?.slice(1)
          .map(Number),
      }))
      .filter(
        (t): t is { name: string; v: number[] } =>
          !!t.v && compare(t.v, current) < 0,
      )
      .sort((a, b) => compare(b.v, a.v))[0]?.name;
    if (!base) return undefined;
    const range = await gh<{
      commits?: Array<{ sha: string; commit: { message: string } }>;
    }>(`repos/${NITRATE_REPO}/compare/${base}...${head}`);
    if (!range?.commits) return undefined;
    return {
      base,
      head,
      commits: range.commits.map((c) => {
        const title = c.commit.message.split('\n')[0];
        const pr = title.match(/\(#(\d+)\)\s*$/)?.[1];
        return { sha: c.sha, title, ...(pr && { pr: Number(pr) }) };
      }),
    };
  })();
  return nitrateCache;
}

// ---------- Bugs already reported by QA ----------

export interface KnownIssue {
  number: number;
  title: string;
  state: string;
  closedAt?: string;
}

let qaIssuesCache:
  | Promise<Array<KnownIssue & { createdAt: string; qaseIds: Set<string> }>>
  | undefined;

/**
 * The penpot/penpot issues the QA team reported from failing tests (label
 * "team qa autotests"), with the Qase IDs their body cites: 12 of the 17 bugs of
 * the 2.18-2.20 triages cite the Qase ID of the test that failed.
 */
function qaIssues() {
  qaIssuesCache ??= ghAll<{
    number: number;
    title: string;
    state: string;
    created_at: string;
    closed_at: string | null;
    body: string | null;
    pull_request?: unknown;
  }>(
    `repos/${PENPOT_REPO}/issues?labels=${encodeURIComponent('team qa autotests')}&state=all`,
  ).then((list) =>
    list
      .filter((i) => !i.pull_request)
      .map((i) => ({
        number: i.number,
        title: i.title,
        state: i.state,
        ...(i.closed_at && { closedAt: i.closed_at.slice(0, 10) }),
        createdAt: i.created_at,
        qaseIds: qaseIdsIn(i.body ?? ''),
      })),
  );
  return qaIssuesCache;
}

/**
 * Reads the Qase IDs an issue cites: `PENPOT-N` anywhere, links included, and
 * the numbers listed right after "Qase" ("Qase IDs affected: 948, 950") or
 * right before it ("2419 (Qase ID)"), so a version or a value on the same line
 * ("2.20", "5px") isn't taken for one.
 * @param body - Issue body.
 * @returns The Qase IDs, as strings.
 */
function qaseIdsIn(body: string): Set<string> {
  const ids = new Set<string>();
  for (const line of body.split('\n')) {
    for (const [, id] of line.matchAll(/PENPOT-(\d+)/gi)) ids.add(id);
    const text = line.replace(/https?:\/\/\S+/g, '');
    const lists = [
      text.match(/qase[^\d\n]*(\d[\d,\s]*)/i)?.[1],
      text.match(/(?<![\d.])(\d[\d,\s]*)\(?qase/i)?.[1],
    ];
    for (const id of lists.join(' ').match(/\d+/g) ?? []) ids.add(id);
  }
  return ids;
}

/**
 * QA-reported issues that cite a Qase ID of the cluster's tests and were open
 * on the day of the run: a bug fixed before the run isn't the cause again (in
 * the 2.18-2.20 eval, closed ones only matched changes and flaky tests).
 */
async function knownIssues(
  cluster: ClusterInput,
  runDate: string | undefined,
): Promise<KnownIssue[]> {
  const ids = cluster.tests
    .flatMap((t) => (t.qaseId ?? '').split(/[,\s]+/))
    .filter(Boolean);
  if (!ids.length) return [];
  const day = (runDate || new Date().toISOString()).slice(0, 10);
  return (
    (await qaIssues())
      .filter(
        (i) =>
          i.createdAt.slice(0, 10) <= day &&
          (!i.closedAt || i.closedAt >= day) &&
          ids.some((id) => i.qaseIds.has(id)),
      )
      // As it was on the run day: a later close isn't known yet.
      .map(({ number, title, closedAt }) =>
        closedAt && closedAt <= day
          ? { number, title, state: 'closed', closedAt }
          : { number, title, state: 'open' },
      )
  );
}

// ---------- Files that use a translation key or test id ----------

/**
 * Penpot source files that use a translation key or a test id, from GitHub
 * code search (default branch: they rarely move between files).
 */
async function filesUsing(term: string): Promise<string[]> {
  const q = encodeURIComponent(`"${term}" repo:${PENPOT_REPO} path:frontend/src`);
  const res = await gh<{ items?: Array<{ path: string }> }>(
    `search/code?q=${q}&per_page=5`,
  );
  return (res?.items ?? [])
    .map((i) => i.path)
    .filter((path) => /\.(cljs|cljc)$/.test(path));
}

// ---------- Commits by title ----------

const AREA_STOP_WORDS = new Set(
  // Test words and generic UI verbs: they don't say which part of Penpot it is.
  'spec tests page main pages png chrome linux snapshots snapshot expected actual should match screenshot error timeout locator exceeded waiting with without after before into using your enable disable delete create edit add remove open close change update show hide select visible item menu sub this await click hover fill press wait name names value values data one per several first last other some all'.split(
    ' ',
  ),
);

function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  // wrapping → wrapp → wrap; renamed and rename → renam.
  if (/([b-df-hj-np-tv-z])\1$/.test(w)) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/**
 * Words that name the area of a failure, with a weight: the locator's texts
 * and the line of the error say most, then the spec name and the page object
 * method, then the test title, then the spec folders.
 */
function areaWords(
  cluster: ClusterInput,
  methods: string[],
  strong: string[],
): Map<string, number> {
  const camel = (text: string) =>
    text
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .replace(/([a-z\d])([A-Z])/g, '$1 $2');
  const out = new Map<string, number>();
  const add = (texts: string[], weight: number) => {
    for (const w of texts.flatMap((t) => words(camel(t)))) {
      if (AREA_STOP_WORDS.has(w) || /^\d+$/.test(w)) continue;
      const key = stem(w);
      out.set(key, Math.max(out.get(key) ?? 0, weight));
    }
  };
  // Folders say less than the spec's own name (your-account/integrations/mcp-server).
  add(
    cluster.files.flatMap((f) => f.split('/').slice(0, -1)),
    0.5,
  );
  add(
    cluster.tests.map((t) => t.title),
    1,
  );
  add(
    cluster.files.map((f) =>
      f
        .split('/')
        .pop()!
        .replace(/\.spec\.[jt]s$/, ''),
    ),
    1.5,
  );
  add(methods, 1.5);
  add(strong, 2);
  return out;
}

interface TitleMatch {
  repo?: string;
  sha: string;
  title: string;
  pr?: number;
  words: string[];
}

/**
 * Commits of the range whose title names the area, ranked by the weight of
 * the words they share with it (rarer words break ties). Words in more than 8% of the
 * titles say nothing and are skipped.
 */
function commitsByTitle(
  commits: Array<{ sha: string; title: string; pr?: number }>,
  area: Map<string, number>,
): TitleMatch[] {
  if (!commits.length || !area.size) return [];
  const titleWords = commits.map(
    (c) =>
      new Set(
        c.title
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .map(stem),
      ),
  );
  const rarity = new Map<string, number>();
  for (const word of area.keys()) {
    const count = titleWords.filter((t) => t.has(word)).length;
    if (count > 0 && count <= Math.max(3, commits.length * 0.08))
      rarity.set(word, 1 / count);
  }
  return commits
    .map((c, i) => {
      const shared = [...rarity.keys()].filter((w) => titleWords[i].has(w));
      const score = shared.reduce(
        (sum, w) => sum + area.get(w)! + 0.1 * rarity.get(w)!,
        0,
      );
      return { sha: c.sha, title: c.title, pr: c.pr, words: shared, score };
    })
    .filter((m) => m.words.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ score: _score, ...m }) => m);
}

// ---------- penpotqa history ----------

export interface HistoryEntry {
  sha: string;
  date: string;
  subject: string;
  why?: string;
}

function git(args: string[]): string {
  try {
    return execFileSync('git', args, {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

/**
 * The problem and cause of a penpotqa PR, from its Description section: the
 * lines about this test (its Qase IDs or spec) and the cause lines first.
 */
function prSummary(body: string, focus: string[]): string {
  const description = body.replace(/\r/g, '').split(/^## How to test/m)[0];
  const section =
    description.match(/## Description\s*\n([\s\S]*?)(?=\n## |$)/)?.[1] ??
    description;
  const lines = section
    .split('\n')
    .map((l) => l.replace(/<img[^>]*>/g, '').trim())
    .filter((l) => l && !/^(_|#|\[Taiga|https?:\/\/tree\.taiga)/.test(l));
  const escaped = focus.map(escapeRegExp);
  const about = escaped.length
    ? new RegExp(`\\b(${escaped.join('|')})\\b`)
    : undefined;
  const cause = /\bCause\b|penpot\/penpot(-nitrate)?(#|\s|`)|`[0-9a-f]{9,}`/;
  const picked = new Set<number>();
  lines.forEach((line, i) => {
    if (about?.test(line))
      for (let j = i; j < Math.min(lines.length, i + 4); j++) picked.add(j);
    if (cause.test(line)) picked.add(i);
  });
  const chosen = picked.size
    ? [
        lines[0],
        ...[...picked]
          .sort((a, b) => a - b)
          .filter((i) => i > 0)
          .map((i) => lines[i]),
      ]
    : lines;
  return chosen.join(' ').replace(/\s+/g, ' ').trim().slice(0, 600);
}

/**
 * The penpotqa commits of the last 90 days that changed the lines of the
 * failing test and of its page object method (git log -L), read at `codeRef`
 * so later fixes don't leak in, with the description of their PR: a test
 * already updated for a Penpot change, a flaky fix, or a recent test change
 * that may be the cause.
 * @param focus - Qase IDs and spec names, to pick the PR lines about this test.
 */
async function penpotqaHistory(
  blocks: TestBlock[],
  codeRef: string,
  focus: string[],
): Promise<HistoryEntry[]> {
  const ref = codeRef || 'HEAD';
  const refDate = git(['log', '-1', '--format=%cI', ref]);
  if (!refDate || !blocks.length) return [];
  const since = new Date(Date.parse(refDate) - 90 * 86_400_000).toISOString();
  const ranges = blocks.flatMap((b) => {
    const first = Number(b.code.match(/^\D*(\d+) \|/)?.[1] ?? b.line);
    const last = first + b.code.split('\n').length - 1;
    return ['-L', `${first},${last}:${b.path}`];
  });
  const lines = git([
    'log',
    ref,
    `--since=${since}`,
    '-s',
    '--format=%h%x09%cs%x09%s',
    ...ranges,
  ])
    .split('\n')
    .filter((l) => /^[0-9a-f]{7,}\t/.test(l))
    .slice(0, 6);
  const out: HistoryEntry[] = [];
  for (const line of lines) {
    const [sha, date, subject] = line.split('\t');
    const pr = subject.match(/\(#(\d+)\)\s*$/)?.[1];
    const body = pr
      ? (await gh<{ body?: string }>(`repos/${PENPOTQA_REPO}/pulls/${pr}`))?.body
      : undefined;
    out.push({ sha, date, subject, ...(body && { why: prSummary(body, focus) }) });
  }
  return out;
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
  locatorTexts: string[];
  uiFiles: string[];
  keyFiles: string[];
  translations: TranslationMatch[];
  matchedCommits: CommitEvidence[];
  otherCommits: CommitEvidence[];
  titleCommits: TitleMatch[];
  commitsChecked: number;
  changelog: string[];
  issues: Array<{ number: number; title: string; url: string; repo: string }>;
  knownIssues: KnownIssue[];
  /** The penpot-nitrate range, for the tests/enterprise clusters. */
  nitrate?: { base: string; head: string; total: number };
  issueQuery: string[];
  code: TestBlock[];
  history: HistoryEntry[];
  signals: string[];
}

/**
 * Collects the evidence of a cluster.
 * @param options.codeRef - penpotqa commit to read the test code and its
 *   history from (empty: the working tree and HEAD).
 * @param options.knownFlaky - Qase IDs of the known flaky tests, for a hint.
 * @param options.runDate - Date of the run: QA issues created later are left out.
 * @param options.appVersion - Penpot version tested, for the penpot-nitrate range.
 */
export async function collectEvidence(
  cluster: ClusterInput,
  changes: ChangesInput | null,
  {
    codeRef = '',
    knownFlaky,
    runDate,
    appVersion,
  }: {
    codeRef?: string;
    knownFlaky?: Set<string>;
    runDate?: string;
    appVersion?: string;
  } = {},
): Promise<Evidence> {
  const error = cluster.errorSample;
  const texts = errorTexts(error);
  const named = locatorTexts(error);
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
  const baseSha = changes?.base ? await fullSha(changes.base) : undefined;
  const translations = headSha
    ? translationMatches(
        await enPo(headSha),
        baseSha ? await enPo(baseSha) : undefined,
        texts,
        named,
      )
    : [];
  const telling = translations.filter((t) => t.side !== 'both');
  const ids = testIds(error);
  // Locator texts with no en.po key are written in the Penpot code as they are.
  const literalTexts = named.filter(
    (n) =>
      n.length >= 4 &&
      !translations.some(
        (t) => t.text.toLowerCase() === normalizeText(n).toLowerCase(),
      ),
  );

  // Without CSS-module classes (getByRole, getByTestId…), the files that use the
  // locator's test ids and the keys of its texts are the UI files to look at.
  // At most 3 searches: GitHub code search allows about 10 a minute.
  const keyFiles: string[] = [];
  if (!files.length)
    for (const term of [...ids, ...telling.map((t) => t.key)].slice(0, 3))
      for (const path of await filesUsing(term))
        if (!keyFiles.includes(path)) keyFiles.push(path);

  const classNames = [...new Set(cssModuleClasses(error).map((c) => c.name))].filter(
    (n) => n.length >= 8,
  );
  const keyTails = telling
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
  for (const id of ids) if (!termKinds.has(id)) termKinds.set(id, 'test id');
  for (const text of literalTexts.map(normalizeText))
    if (!termKinds.has(text)) termKinds.set(text, 'locator text');
  for (const text of [expectedDiff, receivedDiff])
    if (text && text.length >= 12) termKinds.set(normalizeText(text), 'text');
  const terms = [...termKinds.keys()];
  const onlyIn = new Map(classNames.map((name) => [name, new Set(files)]));

  const inRange = new Map((changes?.commits ?? []).map((c) => [c.sha, c]));
  const candidateFiles = [
    ...files,
    ...keyFiles,
    ...(telling.length ? [PO_FILE] : []),
  ];
  const touched: Map<string, Set<string>> = headSha && inRange.size
    ? await commitsTouching(headSha, candidateFiles, inRange)
    : new Map();

  // Translation updates are frequent and rarely the cause: the commits that only
  // touched en.po get their own cap, and are listed only when their diff matches.
  const entries = [...touched.entries()];
  const poOnly = (files: Set<string>) => files.size === 1 && files.has(PO_FILE);
  const ordered = [
    ...entries.filter(([, f]) => !poOnly(f)).slice(0, MAX_UI_COMMITS),
    ...entries.filter(([, f]) => poOnly(f)).slice(0, MAX_PO_COMMITS),
  ];

  // Plan B for failures with no UI file (role locators, snapshots): the
  // commits whose title names the area. Their diffs are checked too.
  const code = testCode(cluster, codeRef);
  const methods = code
    .filter((c) => c.path.startsWith('pages/'))
    .map((c) => c.code.match(/^\s*\d+ \|\s*(?:async\s+)?(\w+)\s*\(/)?.[1] ?? '');
  // The line of the error's code frame (> 1909 | await this.createAnnotationTick.click()).
  const frameLine = error.match(/^>\s*\d+ \|(.*)$/m)?.[1] ?? '';
  const area = areaWords(cluster, methods, [...named, frameLine]);
  const byTitle = commitsByTitle(changes?.commits ?? [], area).filter(
    (m) => !touched.has(m.sha),
  );
  if (!files.length && !keyFiles.length)
    for (const m of byTitle.slice(0, 4)) ordered.push([m.sha, new Set<string>()]);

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
  // Enterprise features live in penpot-nitrate, released with Penpot: its
  // commits whose title names the area, with their diff checked as above.
  const enterprise = cluster.files.some((f) => f.startsWith('enterprise/'));
  const nitrate = enterprise ? await nitrateRange(appVersion) : undefined;
  if (enterprise && !nitrate)
    notes.push(
      'penpot-nitrate range not available: enterprise clusters only see Penpot commits.',
    );
  const nitrateByTitle = commitsByTitle(nitrate?.commits ?? [], area).map((m) => ({
    ...m,
    repo: 'penpot-nitrate',
  }));
  for (const m of nitrateByTitle.slice(0, 4)) {
    const detail = terms.length
      ? await gh<{ files?: Array<{ filename: string; patch?: string }> }>(
          `repos/${NITRATE_REPO}/commits/${m.sha}`,
        )
      : undefined;
    const { matches, hunks, score } = matchingHunks(
      detail?.files ?? [],
      terms,
      onlyIn,
    );
    checked.push({
      repo: 'penpot-nitrate',
      sha: m.sha.slice(0, 10),
      title: m.title,
      pr: m.pr,
      files: [],
      matches: matches.map((term) => `${term} (${termKinds.get(term)})`),
      hunks,
      score,
    });
  }

  // Title commits whose diff matched are listed with the matched ones.
  const shown = new Set(checked.filter((c) => c.matches.length).map((c) => c.sha));

  const issueQuery = words(cluster.tests[0]?.title ?? '').slice(0, 3);

  return {
    texts: { ...texts, expectedDiff, receivedDiff },
    locators: locators(error),
    locatorTexts: named,
    uiFiles: files,
    keyFiles,
    translations,
    matchedCommits: checked
      .filter((c) => c.matches.length)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_MATCHED_COMMITS),
    otherCommits: checked
      .filter(
        (c) => !c.matches.length && c.files.length && !poOnly(new Set(c.files)),
      )
      .slice(0, MAX_OTHER_COMMITS),
    titleCommits: [...nitrateByTitle.slice(0, 4), ...byTitle]
      .filter((m) => !shown.has(m.sha.slice(0, 10)))
      .slice(0, 6),
    commitsChecked: checked.length,
    changelog: headSha
      ? await changelogLines(headSha, changes?.base, [...area.keys()])
      : [],
    issues: await openIssues(issueQuery, enterprise),
    knownIssues: await knownIssues(cluster, runDate),
    ...(nitrate && {
      nitrate: {
        base: nitrate.base,
        head: nitrate.head,
        total: nitrate.commits.length,
      },
    }),
    issueQuery,
    code,
    history: await penpotqaHistory(code, codeRef, [
      ...new Set(
        cluster.tests
          .flatMap((t) => (t.qaseId ?? '').split(/[,\s]+/))
          .filter(Boolean),
      ),
      ...cluster.files.map((f) =>
        f
          .split('/')
          .pop()!
          .replace(/\.spec\.[jt]s$/, ''),
      ),
    ]),
    signals: signals(cluster, changes, knownFlaky),
  };
}

/** The test blocks, the page object method each calls, and the error location. */
function testCode(cluster: ClusterInput, codeRef: string): TestBlock[] {
  const error = cluster.errorSample;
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
  return code;
}
