---
name: spec-conventions
description: Conventions every penpotqa spec file must follow, new, edited or migrated, .spec.ts or .spec.js — project imports with path aliases, sorted and with no unused ones, page objects declared at file scope, team names from createTeamName(), typed local fixtures, explicit null guards instead of `!`, test.step grouping and naming, no expect() in specs except toHaveScreenshot, Qase IDs always wrapped in an array, and one "(ID) <case title>" parent step per case in merged tests. Use this skill whenever you write, edit, review or check a spec, its local fixtures or a test title, even when the change is not a migration, and even if the user only says "revisa este test" or "add a test".
metadata:
  scope: code
---

# Spec conventions

Rules for any penpotqa spec and its local fixtures, whether the code is new, edited or migrated. Migration steps (`.spec.js` to `.spec.ts`) live in the `js-to-ts-spec-migration` skill, which relies on these rules.

## 1. Imports

Always use path aliases instead of relative paths for project modules: `fixtures`, page objects, helpers, etc. Only third-party packages keep their original import paths.

Sort all import statements alphabetically by module path:

```typescript
// Correct — sorted alphabetically
import { DashboardPage } from '@pages/dashboard/dashboard-page';
import { TeamPage } from '@pages/dashboard/team-page';
import { MainPage } from '@pages/workspace/main-page';
import { mainTest } from 'fixtures';
import { createTeamName } from 'helpers/teams/create-team-name';
import { qase } from 'playwright-qase-reporter/playwright';
```

Remove any import or variable that is not referenced in the file. Common leftovers are page objects imported and instantiated in `beforeEach` but never used in any test:

```typescript
// Incorrect — imported and instantiated but never used in tests
import { AssetsPanelPage } from '@pages/workspace/assets-panel-page';

let assetsPanelPage: AssetsPanelPage;

mainTest.beforeEach(async ({ page }) => {
  assetsPanelPage = new AssetsPanelPage(page); // remove this too
});
```

## 2. Declare page objects and variables at file scope

Declare page object instances as `let` variables **outside** of `beforeEach`, and assign them inside `beforeEach`. This applies at every scope level: outer `describe`, inner `describe`, etc.

**Exception — the workspace on `demoAccountFileTest`.** Specs on `demoAccountFileTest` (or a feature fixture that extends it) don't declare workspace page objects: they destructure the shared fixtures `workspacePage`, `layersTab`, `assetsTab`, `toolbar`, `canvas`, `designTab`, `prototypeTab` and `inspectTab`, and reach sections through their tab (`designTab.stroke`, never a `let stroke`). The right sidebar tabs are always named `designTab`, `prototypeTab` and `inspectTab`, as fixtures and as `rightSidebar` properties. `let` + `beforeEach` stays for specs that don't use `demoAccountFileTest`, and for legacy page objects (`designPanelPage`…) a feature fixture doesn't provide.

```typescript
// Correct
demoAccountFileTest(
  qase([1234], 'Add a stroke'),
  async ({ mainPage, designTab }) => {
    await mainPage.createDefaultRectangleByCoordinates(200, 200);
    await designTab.stroke.addStroke();
  },
);

// Incorrect — a second WorkspacePage and a variable per section
let stroke: StrokeSectionComponent;

demoAccountFileTest.beforeEach(async ({ page }) => {
  stroke = new WorkspacePage(page).rightSidebar.designTab.stroke;
});
```

```typescript
// Correct
let profilePage: ProfilePage;

mainTest.beforeEach(async ({ page }) => {
  profilePage = new ProfilePage(page);
});

// Incorrect — declaring inside beforeEach makes them unavailable to tests
mainTest.beforeEach(async ({ page }) => {
  const profilePage: ProfilePage = new ProfilePage(page);
});
```

Always generate the team name using `createTeamName()` — never `random().concat('autotest')`:

```typescript
// Correct
import { createTeamName } from 'helpers/teams/create-team-name';

const teamName = createTeamName();

// Incorrect
import { random } from 'helpers/string-generator';

const teamName = random().concat('autotest');
```

## 3. Type the local fixtures

Add a type for the **new** fixtures only and pass it as a generic to `.extend()`:

```ts
import { ProfilePage } from '@pages/profile-page';
import { mainTest } from 'fixtures';

type YourAccountFixtures = {
  profilePage: ProfilePage;
};

export const profileTest = mainTest.extend<YourAccountFixtures>({
  profilePage: async ({ page }, use) => {
    const profilePage = new ProfilePage(page);
    // setup...
    await use(profilePage);
  },
});
```

Because `profileTest` extends `mainTest`, it automatically inherits all of `mainTest`'s fixtures (e.g. `page`). You only need to declare the **new** fixtures in the generic type. Both base and custom fixtures are available in every test:

```ts
profileTest(qase([205], 'Logout from Account'), async ({ page, profilePage }) => {
  // page comes from mainTest, profilePage comes from YourAccountFixtures
});
```

## 4. Handle nullable return values explicitly

When an async helper returns `T | null | undefined` (e.g. `getRegisterMessage`, `waitMessage`, Stripe helpers), add an explicit null guard instead of using the non-null assertion operator (`!`). A null guard narrows the type for TypeScript and produces a clear failure message if the value is missing:

```ts
// Avoid — suppresses the error but crashes at runtime with no useful message
await checkNewEmailText(changeEmail!.inviteText, name, newEmail);
await page.goto(changeEmail!.inviteUrl);

// Prefer — fails fast with an explicit message and narrows the type
const changeEmail = await getRegisterMessage(email);
if (!changeEmail) throw new Error('Email confirmation not received');
await checkNewEmailText(changeEmail.inviteText, name, newEmail);
await page.goto(changeEmail.inviteUrl);
```

## 5. Test steps

Wrap the test body in `mainTest.step()` calls (or the `step()` of the fixture the test uses) grouping actions by logical phase. If a test already has steps, keep them as they are, except to split a step that mixes actions and checks. If it has none, add them, using descriptive names that reflect what each group of actions does:

```typescript
mainTest(qase([607], 'Add flex layout to board from right click'), async () => {
  await mainTest.step('Add flex layout via right click', async () => {
    await mainPage.addFlexLayoutViaRightClick();
  });

  await mainTest.step('Verify flex layout is applied', async () => {
    await designPanelPage.checkFlexLayoutSectionIsVisible();
  });
});
```

**Step naming rules:**

- Use action-oriented names: `'Add flex layout via right click'`, `'Verify flex layout is applied'`
- Group setup actions together, assertions together
- Keep step names short and descriptive — no Qase IDs in the step name, except when the test covers more than one Qase case: then group each case's steps in a parent step titled `(ID) <Qase case title>` (see section 7)
- Steps live in the spec, never in page objects (see the `page-objects` skill)

**No `expect()` in the spec.** The only assertion a spec writes itself is
`toHaveScreenshot`. Every other check is a `check…()` method on the page object
that owns the UI, even when the locator is already exposed (section 1 of the
`test-suite-patterns` skill). Older specs still have raw `expect`,
`toEqual` or `toMatchSnapshot`; don't copy them.

## 6. Qase IDs

Always wrap the Qase ID(s) in an array, even for a single ID — never pass a bare number:

```typescript
// Correct
qase([607], 'Add flex layout to board from right click');
qase(
  [2905, 2873],
  'Selecting via the Token Icon and detaching via the detach button',
);

// Incorrect — bare number, not wrapped in an array
qase(607, 'Add flex layout to board from right click');
```

## 7. Tests that cover several cases

The array lists every covered ID. Each case's steps go inside one parent step
titled `(ID) <Qase case title>`:

- the ID goes only on the parent step, never on its child steps;
- a step shared by several cases goes in the parent step of the first case
  that needs it, with that one ID, never `(a, b)`;
- `Setup:` steps that belong to no case stay outside, without an ID;
- a test that covers a single case has no IDs in its step titles.

```typescript
mainTest(
  qase(
    [2905, 2873],
    'Selecting via the Token Icon and detaching via the detach button',
  ),
  async () => {
    await mainTest.step('Setup: create a color token', async () => {
      /* ... */
    });

    await mainTest.step('(2905) Select a token via the token icon', async () => {
      await mainTest.step('Open the token pill menu', async () => {
        /* ... */
      });
      await mainTest.step('Select the token', async () => {
        /* ... */
      });
    });

    await mainTest.step('(2873) Detach a token via the detach button', async () => {
      await mainTest.step('Detach the token', async () => {
        /* ... */
      });
    });
  },
);
```

Use this for new merges; don't restyle existing merged tests unless asked.
A merged test adds up the time of all its cases, and it's slower in CI than
locally: mark it `.slow()` instead of raising its timeout, even if a local run
finishes well under the limit.
