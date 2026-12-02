---
name: js-to-ts-spec-migration
description: Step-by-step migration of a penpotqa spec file from .spec.js to .spec.ts — converting require to import, migrating local fixture files, adding test steps, renaming and cleaning up the snapshot folder, and verifying with Playwright. Use this skill whenever you migrate, convert or port a .spec.js test (or its fixtures and snapshots) to TypeScript, even if the user only says "pasa este spec a TS" or "migrate this test". The conventions every spec must follow (aliases, import order, file-scope page objects, null guards, steps, Qase IDs) are in the `spec-conventions` skill.
metadata:
  scope: code
---

# JS to TS Migration Guide

Steps to migrate a `.spec.js` test file to `.spec.ts`. The resulting file must follow the `spec-conventions` skill: check it before finishing.

## 1. Convert imports

Replace `require` with `import`, using path aliases for project modules (sorting and unused imports: see `spec-conventions`):

```js
// Before
const { mainTest } = require('../../fixtures');
const { qase } = require('playwright-qase-reporter/playwright');
const { ProfilePage } = require('../../pages/profile-page');

// After
import { ProfilePage } from '@pages/profile-page';
import { mainTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';
```

## 2. Migrate local fixture files

If the spec imports from a local fixture file (e.g. `your-account-fixture.js`), migrate that fixture to `.ts` too, typing the new fixtures as `spec-conventions` describes. Replace `module.exports = { ... }` with named `export` on each const.

## 3. Add test steps

If the original JS test already has steps, keep them as-is. If it has no steps, add them during migration, following the step rules of `spec-conventions`. The step syntax is identical in JS and TS:

```typescript
// JS (before) — no steps
mainTest(qase([607], 'Add flex layout to board from right click'), async () => {
  await mainPage.addFlexLayoutViaRightClick();
  await expect(mainPage.flexLayoutSection).toBeVisible();
});

// TS (after) — steps added
mainTest(qase([607], 'Add flex layout to board from right click'), async () => {
  await mainTest.step('Add flex layout via right click', async () => {
    await mainPage.addFlexLayoutViaRightClick();
  });

  await mainTest.step('Verify flex layout is applied', async () => {
    await expect(mainPage.flexLayoutSection).toBeVisible();
  });
});
```

## 4. Rename snapshot folder and clean up

If a `.spec.js-snapshots` directory exists next to the spec file, rename it to `.spec.ts-snapshots`. Snapshots live directly at the root of that directory (no OS/browser subfolders) — flatten any `linux/chrome` (or other OS/browser) snapshots into the root and delete the rest:

```bash
# 1. Rename the folder
mv tests/path/to/foo.spec.js-snapshots tests/path/to/foo.spec.ts-snapshots

# 2. Flatten linux/chrome snapshots to the root and delete all other OS/browser directories
SNAPSHOTS="tests/path/to/foo.spec.ts-snapshots"
if [ -d "$SNAPSHOTS/linux/chrome" ]; then
  mv "$SNAPSHOTS/linux/chrome"/* "$SNAPSHOTS/"
fi
find "$SNAPSHOTS" -mindepth 1 -maxdepth 1 -type d -exec rm -rf {} +
```

Do this as part of the migration, before confirming it is complete.

## 5. Keep `.js` originals during migration

Do not delete the original `.js` files until the user confirms the migration is complete.

## 6. Verify

Run `npx playwright test --list` to confirm Playwright resolves all tests correctly.
