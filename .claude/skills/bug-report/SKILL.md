---
name: bug-report
argument-hint: <bug description, screenshot, error or failing test>
description: Draft and file a bug report in penpot/penpot on GitHub, following its bug.yml issue template exactly — search open and closed issues for duplicates, ask about missing reproduction steps, flag behaviour that may be by design, find the penpotqa specs and PENPOT Qase cases the bug affects and list them in the report, and only after explicit approval of the final text file the issue with gh (or hand over the text to paste). Use this skill whenever the user describes a Penpot bug and wants an issue, asks to "report this bug", "open/file an issue in penpot", "draft a bug report", or a test fails because of a real Penpot bug that should be reported, even if they don't say GitHub or Qase.
metadata:
  scope: workflow
---

# Bug report for penpot/penpot

Turns a bug the user found (by hand or through a failing test) into an issue
in [penpot/penpot](https://github.com/penpot/penpot) that matches the repo's
bug template, and links it to the automated tests it breaks so devs see
what's affected and QA can find the tests again when the fix lands.

Filing an issue is public and can't be undone cleanly. **Never create it
without the user's explicit OK on the final title and body.**

## 1. Understand the bug

Collect from the user, or from the failing test and its trace:

- The exact click sequence, from a state anyone can reach (new file, new
  board…), not from the user's own project.
- Whether it happens in one file or across files, and whether a shared
  library, a team, a plan or an imported file is involved.
- Where it was seen: instance (design.penpot.app, PRE, HOURLY, local) and,
  if they know it, the version (`Help & Learning` → `About Penpot` in the
  profile menu shows it).

If a step is missing or the description is ambiguous, ask short, concrete
questions instead of guessing. One round of questions is better than a
report devs can't reproduce.

**Could it be by design?** Say so before drafting when the behaviour might
be intentional. For example, typographies are scoped to the file unless the
file is published as a shared library; components from an unpublished file
aren't available elsewhere; viewer-role members can't edit. Ask the user to
confirm it's a bug rather than assuming.

**Is it a feature request?** If what's missing never worked that way, say so
and offer the feature template instead (section 6).

**Is it Enterprise?** Bugs in Nitrate features (Organizations, Admin
Console, Advanced Permissions, SSO, Audit Logs, billing) belong in the
private `penpot/penpot-nitrate`, never in the public `penpot/penpot`. Don't
put Nitrate details in a public issue: stop and ask the user where to file it.

## 2. Look for duplicates

Search open **and** closed issues with a few keyword combinations: the
feature area, the symptom and the UI element ("typography font family",
"text panel empty", "typography style created").

```bash
gh search issues --repo penpot/penpot --limit 20 \
  --json number,title,state,url,updatedAt -- "<keywords>"
```

Pass `--state open|closed` only to narrow it; the default searches both.
If `gh` isn't logged in (`gh auth status`), use the public API, which allows
about 10 unauthenticated searches a minute:

```bash
curl -s "https://api.github.com/search/issues?q=repo:penpot/penpot+is:issue+<kw1>+<kw2>&per_page=20" \
  | jq -r '.items[] | "\(.state)\t#\(.number)\t\(.title)\t\(.html_url)"'
```

Open the closest matches (`gh issue view <n> --repo penpot/penpot` or the
API) and read the steps, not just the title. Report them to the user as
links with one line each: same bug, related, or different and why. A closed
match might be a regression; if so, link it in the new report ("Looks like a
regression of #1234").

Also skim open pull requests for a fix already on its way.

## 3. Find the affected automated tests

The report lists the penpotqa tests the bug breaks, with their Qase cases.

- **Started from a failing test**: take its spec and Qase ID(s) from the
  `qase(...)` call. Check the failure is the bug and not the test (timing,
  locator, changed UI on purpose) before you report anything.
- **Started from a description**: search the specs for the feature's nouns
  and verbs, step texts included, and list the IDs of the matches:

  ```bash
  grep -rniE "<noun>|<verb>" tests --include=*.spec.*
  node .claude/skills/coverage-check/scripts/spec-qase-ids.mjs tests/<area>
  ```

Open each candidate test and keep only those that run the broken path, so
that they fail (or would fail) because of this bug. A test that just touches
the same panel doesn't count. Note skipped/fixme tests as such.

For each kept ID, confirm the case with `qase_get` (project `PENPOT`,
`fields`: `title`, `automation`, `status`). If the Qase MCP isn't available,
list the IDs from the specs and tell the user Qase wasn't checked.

If no test is affected, say so in chat and leave the section out of the
report. That's also a coverage gap worth mentioning: offer `coverage-check`
or `qase-from-issue` once the issue exists.

## 4. Draft the report

Output two things.

**Title**, on its own line: a short, specific description of the symptom,
with no `bug:` prefix (the issue type marks it as a bug) and no trailing
period, as in the repo's recent issues. Start with a capital letter and
make it specific enough to tell it apart from similar issues (`Font family
name not shown in text panel after creating a typography style`, not
`Font issue`). Prefix the area when it helps (`Plugin API: …`,
`Inspect: …`). Write it in English.

**Body**, in one markdown code block ready to paste, with the sections of
[bug.yml](https://github.com/penpot/penpot/blob/develop/.github/ISSUE_TEMPLATE/bug.yml)
in this order and with these exact headers (the form renders each field as
a `###` heading):

````markdown
### Steps To Reproduce

1. Go to …
2. Click on …
3. …

### Expected behavior

<one or two sentences>

### Actual behavior

<one or two sentences; describe what the screenshot or error shows>

### Screenshots or video

[Attach screenshots/video here]

### Desktop (please complete the following information)

- OS:
- Browser & version:

### Smartphone (please complete the following information)

_No response_

### Environment (please complete the following information)

- Host (e.g. https://design.penpot.app, local instance):

### Frontend Stack Trace

```console

```

### Backend Stack Trace

```console

```

### Additional context

**Affected automated tests** ([penpotqa](https://github.com/penpot/penpotqa)):

| Qase case   | Test                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| PENPOT-1234 | [`tests/<area>/<file>.spec.ts`](https://github.com/penpot/penpotqa/blob/main/tests/<area>/<file>.spec.ts#L42) <test title> |
````

Guidelines:

- **Steps**: numbered, concrete and minimal. Someone who doesn't know the
  user's project must be able to follow them exactly.
- **Expected / Actual**: plain statements, no editorialising.
- **Never invent values.** Leave OS, browser, host, version and stack traces
  as blank placeholders when the user hasn't given them, and list what's
  still missing after the draft. A failing test is enough for some of them:
  the test runs Chrome (Playwright's bundled Chromium) on the `BASE_URL`
  instance, and its trace may hold the frontend error.
- Self-hosted only: keep the template's OS / Docker / image lines in
  Environment; otherwise drop them.
- **Additional context**: the affected tests table (section 3), a regression
  link if any, and anything else the user gave. Qase links are private, so
  write the case as `PENPOT-<id>` text, not a link. Link the spec on
  `main`, with the line of the test.
- Write `_No response_` in sections the user won't fill (that's what the
  form itself writes), so the body still matches the form.

Then list what's still missing (version, OS, screenshot…) and ask the user
to confirm or correct the draft. Mention that the issue will be created as
type **Bug**, and that milestone, priority, severity and discovered on will
have to be set on the issue afterwards (section 5).

## 5. File it

Only once the user approves this exact title and body. The same steps file
a bug or a feature request (section 6); only the form, the labels and the
issue type change:

| Issue           | Form in the new-issue page | Labels                                                                      | Type        |
| --------------- | -------------------------- | --------------------------------------------------------------------------- | ----------- |
| Bug             | **Bug**                    | `needs triage`, `team qa`, plus `team qa autotests` when tests are affected | **Bug**     |
| Feature request | **Feature request**        | `needs triage`, `team qa` (never `team qa autotests`: no test is broken)    | **Feature** |

Create it through the REST API, which sets the issue type and the labels in
the same call (`gh issue create` has no type flag, and a body skips the issue
forms, so it would leave the issue untyped):

```bash
gh api -X POST repos/penpot/penpot/issues \
  -f title="<title>" \
  -F body=@<scratchpad>/issue.md \
  -f type=Bug \
  -f 'labels[]=needs triage' -f 'labels[]=team qa' \
  --jq '{url: .html_url, type: .type.name, labels: [.labels[].name]}'
```

Write the body to a file in the scratchpad first; quoting a multi-line body
inline breaks the code fences. The issue is always created with `type=Bug`
for a bug (`type=Feature` for a feature request), never untyped.
`needs triage` is the label both forms add, and `team qa` marks the issue as
reported by QA. For a bug that breaks at least one automated test (the
affected tests table from section 3 isn't empty), also add
`-f 'labels[]=team qa autotests'`.

Check the response: without triage permission GitHub silently drops the
type and the labels instead of failing. If `type` comes back empty or a
label is missing, tell the user to set them on the issue (or to ask someone
with permission), naming exactly which ones are missing.

Screenshots can't be uploaded with `gh`: tell the user to drag them into the
issue after it's created.

If `gh` isn't logged in, or the user prefers to file it by hand, give them
the text and the link https://github.com/penpot/penpot/issues/new/choose,
with the form to select and the labels to add from the table. Picking the
form there sets the type on its own; check it shows **Bug** (or **Feature**)
before submitting.

**Mandatory fields reminder.** Neither path sets them, so after filing (or
when handing over the text) always remind the user to fill in on the issue:

- **Milestone**
- **Priority**
- **Severity**
- **Discovered on**

Suggest a value for each when the conversation gives one (e.g. the instance
where it was seen for Discovered on, the release being tested for the
milestone), but don't set them yourself.

After filing a bug, give the issue URL and offer, without doing it:

- adding the issue link to the affected Qase cases (each Qase write needs
  approval),
- marking the affected tests `test.fixme` with the issue URL in a comment
  until the fix lands, if they block the daily run.

After filing a feature request, just give the issue URL.

## 6. Feature request instead

If it's a missing capability rather than broken behaviour, use the
[feature.yml](https://github.com/penpot/penpot/blob/develop/.github/ISSUE_TEMPLATE/feature.yml)
sections and a title that names the capability:

```markdown
### Is your feature request related to a problem? Please describe

### Describe the solution you'd like

### Describe alternatives you've considered

### Additional context
```

Then file it with section 5, using the **Feature request** row of its table.
