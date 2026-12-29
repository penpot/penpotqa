#!/usr/bin/env node
/**
 * Shows in which Penpot environments the fix of an issue is deployed, by
 * checking whether each environment's build contains the fix commit. Read-only.
 *
 *   node deployed.mjs                 bugs in "Ready for QA" (project Main)
 *   node deployed.mjs 13910 13911     these penpot/penpot issues
 *   node deployed.mjs --commit <sha>  one commit
 *   add --json for the full data (body, comments, fixes, builds)
 *
 * yes       the build contains the commit
 * backport  another commit in the build has the same title (cherry-pick)
 * no        the build doesn't contain it
 * ?         couldn't be checked
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const REPO = 'penpot/penpot';
const MAIN_PROJECT = 8;
const ENVS = {
  PRO: 'https://design.penpot.app/',
  PRE: 'https://design.penpot.dev/',
  HOURLY: 'https://hourly.penpot.dev/',
  TOKENS: 'https://tokens.penpot.dev/',
};

async function gh(...args) {
  const { stdout } = await run('gh', ['api', ...args], {
    maxBuffer: 64 * 1024 * 1024,
    timeout: 30_000,
  });
  return JSON.parse(stdout);
}

const ISSUE = `number title url state body author{login}
  issueType{name} milestone{title} labels(first:30){nodes{name}}
  assignees(first:5){nodes{login}}
  projectItems(first:10){nodes{project{number}
    fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}
  comments(first:100){nodes{author{login} createdAt body}}
  closedByPullRequestsReferences(first:10,includeClosedPrs:true){nodes{
    number title url state baseRefName mergeCommit{oid}}}`;

const status = (issue) =>
  issue.projectItems.nodes.find((item) => item.project.number === MAIN_PROJECT)
    ?.fieldValueByName?.name;

/** Same filter as the board. Closed issues count: merging a PR closes them. */
async function queue() {
  const filter = 'is:issue -label:"no qa" status:"Ready for QA" type:Bug';
  const found = [];
  let after = null;
  do {
    const args = ['graphql', '-f', `q=${filter}`];
    if (after) args.push('-f', `after=${after}`);
    const { data } = await gh(
      ...args,
      '-f',
      `query=query($q:String!,$after:String){organization(login:"penpot"){
        projectV2(number:${MAIN_PROJECT}){items(first:50,query:$q,after:$after){
          pageInfo{hasNextPage endCursor} nodes{content{... on Issue{${ISSUE}}}}}}}}`,
    );
    const { nodes, pageInfo } = data.organization.projectV2.items;
    found.push(...nodes.map((item) => item.content));
    after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (after);
  // checked again here in case the API ignores part of the filter
  return found.filter((issue) => issue?.number && status(issue) === 'Ready for QA');
}

async function readIssue(number) {
  const { data } = await gh(
    'graphql',
    '-f',
    `query={repository(owner:"penpot",name:"penpot"){issue(number:${number}){${ISSUE}}}}`,
  );
  return data.repository.issue;
}

async function readCommit(ref) {
  const { sha, commit } = await gh(
    `repos/${REPO}/commits/${encodeURIComponent(ref)}`,
  );
  return {
    sha,
    title: commit.message.split('\n')[0],
    authored: commit.author.date,
    committed: commit.committer.date,
  };
}

async function readBuild(name, url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    const html = await response.text();
    const version = html.match(/penpotVersion\s*=\s*"([^"]+)"/)?.[1];
    if (!version) throw new Error('no version in the page');
    // "2.21.0-RC1-5-g8db413d2a0b" is 5 commits after a tag; otherwise it's a tag
    const ref = version.match(/-g([0-9a-f]{7,40})$/)?.[1] ?? version;
    return { name, url, version, ...(await readCommit(ref)) };
  } catch (error) {
    return { name, url, error: error.message.split('\n')[0] };
  }
}

/** The PR number GitHub appends on squash changes between branches. */
const bareTitle = (title) => title.replace(/\s*\(#\d+\)$/, '').trim();

async function isDeployed(fix, build) {
  if (build.error) return '?';
  try {
    const { status: relation } = await gh(
      `repos/${REPO}/compare/${fix.sha}...${build.sha}?per_page=1`,
    );
    if (relation === 'ahead' || relation === 'identical') return 'yes';
    if (build.committed < fix.authored) return 'no';
    for (let page = 1; page <= 5; page++) {
      const commits = await gh(
        `repos/${REPO}/commits?sha=${build.sha}&since=${fix.authored}&per_page=100&page=${page}`,
      );
      const same = commits.some(
        ({ commit }) =>
          bareTitle(commit.message.split('\n')[0]) === bareTitle(fix.title),
      );
      if (same) return 'backport';
      if (commits.length < 100) return 'no';
    }
    return '?';
  } catch {
    return '?';
  }
}

/** Merged linked PRs; without them, the commits named in the comments. */
async function findFixes(issue) {
  const merged = issue.closedByPullRequestsReferences.nodes.filter(
    (pr) => pr.state === 'MERGED' && pr.mergeCommit,
  );
  if (merged.length) {
    return Promise.all(
      merged.map(async (pr) => ({
        source: `PR #${pr.number} → ${pr.baseRefName}`,
        ...(await readCommit(pr.mergeCommit.oid)),
      })),
    );
  }
  const named = new Map();
  for (const { author, body } of issue.comments.nodes) {
    for (const match of body.matchAll(/\b(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/g)) {
      const [sha] = match;
      // "no longer happens on `staging` (8db413d2a0)" names the build tested
      const before = body.slice(0, match.index);
      if (/\b(staging|develop|main|PRE|HOURLY|PRO|build)\W{0,4}$/i.test(before)) {
        continue;
      }
      if (!named.has(sha)) named.set(sha, author?.login ?? 'unknown');
    }
  }
  const commits = await Promise.all(
    [...named].map(([sha, login]) =>
      readCommit(sha).then(
        (commit) => ({
          source: `named by ${login}, confirm it's the fix`,
          ...commit,
        }),
        () => null,
      ),
    ),
  );
  return commits.filter(Boolean);
}

const args = process.argv.slice(2);
const json = args.includes('--json');
const commitAt = args.indexOf('--commit');
const numbers = args.filter((arg) => /^\d+$/.test(arg));

const buildsPromise = Promise.all(
  Object.entries(ENVS).map(([name, url]) => readBuild(name, url)),
);
let issues;
if (commitAt >= 0) {
  issues = [
    {
      title: 'Commit',
      fixes: [{ source: 'given', ...(await readCommit(args[commitAt + 1])) }],
    },
  ];
} else {
  issues = numbers.length
    ? await Promise.all(numbers.map(readIssue))
    : await queue();
  await Promise.all(
    issues.map(async (issue) => {
      issue.fixes = await findFixes(issue);
    }),
  );
}
const builds = await buildsPromise;
const cache = new Map();
await Promise.all(
  issues.flatMap((issue) =>
    issue.fixes.map(async (fix) => {
      fix.deployed = {};
      await Promise.all(
        builds.map(async (build) => {
          const key = `${fix.sha} ${build.name}`;
          if (!cache.has(key)) cache.set(key, isDeployed(fix, build));
          fix.deployed[build.name] = await cache.get(key);
        }),
      );
    }),
  ),
);

if (json) {
  console.log(JSON.stringify({ builds, issues }, null, 2));
} else {
  for (const build of builds) {
    console.log(
      `${build.name}\t${build.version ?? build.error}\t${build.committed ?? ''}`,
    );
  }
  for (const issue of issues) {
    console.log(`\n${issue.number ? `#${issue.number} ` : ''}${issue.title}`);
    if (!issue.fixes.length) console.log('  no fix commit found');
    for (const fix of issue.fixes) {
      const where = Object.entries(fix.deployed).map(
        ([env, value]) => `${env}=${value}`,
      );
      console.log(
        `  ${fix.sha.slice(0, 11)} ${where.join(' ')} | ${fix.title} (${fix.source})`,
      );
    }
  }
}
