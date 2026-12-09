# Handling outdated tests after a Penpot release

The team's protocol for existing cases a change makes outdated. This skill
does Part 1 (Qase) for the cases agreed in the preview, and reports the
Part 2 list of affected automated tests; it doesn't edit specs. Part 3 is
here so the report can say what resolving each test involves.

When product updates change functionality, the matching Qase cases need
updating or removal. If left alone, their Playwright tests fail on every run
and add noise to release triage. This workflow keeps those known failures out
of the reports while both tools stay in sync.

## Overview

Every affected case goes through one of two **operations**:

- **Update**: the feature still exists but changed. The case is rewritten and
  kept.
- **Deletion**: the feature was removed, or the case is replaced by new ones.
  The case is kept only until its replacement is automated.

Each operation touches two tools:

- **Qase**: the case's **fields** change (Status, Revision reason, …) — Part 1.
- **Playwright**: the automated test is listed as an update or a deletion
  (Part 2) and resolved when the change reaches PRE (Part 3).

Qase values are fields, in italics (_Outdated_). The protocol doesn't use the
Qase **Tags** field.

## Order of work

1. Qase: update the case fields (Part 1).
2. Playwright: list the affected automated tests, as updates or deletions
   (Part 2).
3. Playwright: resolve each listed test, by updating or deleting it, when the
   change reaches PRE (Part 3).

## Part 1 — Qase: update the case fields

### Fields for both operations

For every affected case:

- Add the current release (the release that brings the change — see Penpot
  Release in step 6 of `SKILL.md`) to **Penpot Release**, keeping the releases
  already there.

If the case is automated, also:

- Tick **To be reviewed**.
- Set **Revision reason** as given for the operation below.
- Add a short **Revision comment** with context or instructions. Keep it
  brief.

### Update

- Edit the steps or expected results to match the release changes.
- If automated, set **Revision reason** to _Outdated_ and _To automate_ (even
  though it is already automated).
- Example Revision comment: "Automated test should be updated."

### Deletion

- Prefix the title with `[DEPRECATED, <release>]`, e.g. `[DEPRECATED, 2.19]`.
  Leave the automated test's title unchanged: tests are linked by Qase ID, so
  the mismatch is harmless.
- Set **Status** to _Deprecated_.
- Set **Type** to _Non-regression_, so it isn't added to a test run by
  mistake.
- If automated, set **Revision reason** to _To delete_.
- Example Revision comment: "Delete the case and its automated test once the
  replacement is automated. Replaced by PENPOT-3700."

Don't edit the steps: the case is going away.

### Qase fields summary

| Qase field                     | Update                     | Deletion                                |
| ------------------------------ | -------------------------- | --------------------------------------- |
| Steps / expected results       | Edited                     | Unchanged                               |
| Penpot Release                 | Current release            | Current release                         |
| Title                          | Unchanged                  | Prefixed with `[DEPRECATED, <release>]` |
| Status                         | _Actual_                   | _Deprecated_                            |
| Type                           | Unchanged                  | _Non-regression_                        |
| To be reviewed (if automated)  | Ticked                     | Ticked                                  |
| Revision reason (if automated) | _Outdated_ + _To automate_ | _To delete_                             |

## Part 2 — Playwright: list the affected automated tests

List every automated test whose Qase case was updated or deprecated in
Part 1, in two groups:

- **Updates**: the case was updated. The feature still exists, but the test
  no longer matches its behaviour, so it has to be rewritten to the new steps.
- **Deletions**: the case was deprecated. The feature was removed or the case
  is replaced by new ones, so the test has to be deleted once its
  replacement is automated.

Each entry gives the spec and line, the Qase case as a link with its title,
and what changed in the product; a deletion also names the replacement case.

```markdown
**Updates**

- `tests/composition/path/composition-path-node-panel.spec.ts:150` — [PENPOT-547](https://app.qase.io/case/PENPOT-547) Merge nodes (via Node panel and CTRL+J shortcut): Node panel buttons now appear/disappear instead of becoming active/inactive (2.19).

**Deletions**

- `tests/<dir>/<file>.spec.ts:<line>` — [PENPOT-544](https://app.qase.io/case/PENPOT-544) Add nodes (via Node panel and SHIFT++ shortcut): Add node button removed (2.19). Replaced by PENPOT-3700.
```

Moved or reorganized cases don't go in the list: their tests still match the
product.

**Recommendation:** resolve these tests when the change reaches PRE (feature
freeze). From then on they fail on every run against PRE and add noise to
release triage.

## Part 3 — Playwright: resolve the listed test

### Update

1. Update the automated test to match the new Qase steps.
2. Regenerate any affected baselines.
3. In Qase, untick **To be reviewed** and clear **Revision reason**.

### Deletion

Delete the test when its replacement is automated, together with the
page-object methods only it used and its snapshots in
`tests/{dir}/{file}-snapshots/`. Then delete the case in Qase. The code stays
in git history.

## Things to keep in mind

- List only automated tests whose Qase case actually changed. Don't use this
  list for flaky or broken tests.
