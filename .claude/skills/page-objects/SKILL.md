---
name: page-objects
description: How to structure Playwright page objects in penpotqa as pages and scoped components that mirror the Penpot UI (WorkspacePage → left sidebar, toolbar, viewport, palettes, right sidebar → panels and sections). Use this skill whenever you create, extend, move or refactor anything under pages/, add locators or methods to a page object, split a large page object such as design-panel-page.js or main-page.js, decide where a new locator or method belongs, or write a spec that needs workspace page objects — even if the user only says "add a method to the design panel" or "where should this go".
metadata:
  scope: code
---

# Page objects: pages and components that mirror the Penpot UI

The page object tree follows what a person sees on screen. If you can point at
it in Penpot, its file path should read the same way:
`workspace/right-sidebar/design-tab/fill-section-component.ts` is the Fill
section of the Design tab in the right sidebar.

Why: the legacy objects are flat "panel pages" (`design-panel-page.js` is 2,800
lines, `main-page.js` 1,433), panels inherit from `MainPage` only to reuse its
methods, and most locators start from `page`, so a `Radius` textbox can match
in the wrong panel. Scoped, composed components fix all three.

## Page or component?

|                     | Page                                                    | Component                                      |
| ------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| What it is          | Something you navigate to (has its own route)           | A region inside a page                         |
| Base class          | `BasePage`                                              | `BaseComponent`                                |
| Locators start from | `page`                                                  | `this.root`                                    |
| Owns                | Route, navigation, save state, its top-level components | One UI region and its child components         |
| Examples            | `WorkspacePage`, `ViewModePage`, `DashboardPage`        | `LayersPanelComponent`, `FillSectionComponent` |
| File name           | `*-page.ts`                                             | `*-component.ts`                               |

View mode has its own route, so it is a page (`pages/view-mode/view-mode-page.ts`),
not a mode of `WorkspacePage`.

A **mode** inside a page (path editing, text editing) is not a page, even when
it changes a lot of the screen. It has no route; it changes what some regions
show. Model each changed region as a component in that region's folder, and put
the actions that span regions (enter/exit the mode, undo until a state) on
`WorkspacePage`. For example, the path editor is a `PathToolbarComponent` under
`toolbar/` (the path actions that replace the main toolbar) plus a
`PathOverlayComponent` under `viewport/` (the nodes drawn on the canvas). It is
not a `PathEditorPage` that inherits the whole canvas API.

Pure helpers that have no locators (geometry, math, types) aren't page objects;
put them in `helpers/`.

## Rules

1. **Compose, don't inherit.** A page or component exposes its children as
   `readonly` properties built in the constructor. Never extend `MainPage` or
   another component just to call its methods; compose it instead. Only
   `BasePage` / `BaseComponent` are extended.
2. **Scope every locator to `this.root`.** The root is the region's container
   (e.g. `page.getByTestId('right-sidebar')`). Children get a root derived
   from their parent's root. The exception is UI rendered outside the region
   (context menus, modals, dropdown portals): use the shared components for
   those.
   - **`filter({ has })` / `filter({ hasNot })`:** the inner locator is built
     from `this.page`, not `this.root`. Playwright looks for it inside each
     element being filtered, so `has: this.root.getByText(name)` searches for
     the root locator inside each element and never matches. A positive check
     then always fails, and a negative one (`toHaveCount(0)`) always passes,
     even when the element is there.

     ```ts
     // Correct — outer locator from this.root, inner from this.page
     this.layerRows.filter({ has: this.page.getByText(name, { exact: true }) });
     // Incorrect — never matches
     this.layerRows.filter({ has: this.root.getByText(name, { exact: true }) });
     ```

3. **Shared UI is a component too.** Context menu, modal, color picker and
   scrollable list live in `pages/components/` and are composed wherever
   they're needed, not copied into each panel.
4. **Assertions are methods on the component that owns the UI.** Name new
   ones `check…` (`check<Thing>IsVisible()` for `toBeVisible()`); keep existing
   `is…`/`has…` names as they are (see the `test-suite-patterns` skill,
   "Assertions live in page objects").
5. **No Qase data in page objects.** No case IDs (no `caseId` parameter, no
   `(490)` prefix) and no `test.step()` named after Qase steps. Page objects
   expose step-free actions and `check…()` methods; the spec owns every step.
   When moving a step-wrapped spec helper into a page object, split it into
   step-free actions (e.g. `placeNode(point)`) and keep the steps in the spec,
   even if a few short steps repeat across tests.
6. **TypeScript only** for new and moved files. Name each file after the
   class it exports.
7. **Prefer `getByRole` / `getByTestId` / `getByText`** over CSS selectors,
   per CLAUDE.md. A section with no role or label (Export, Shadow, Guides) may
   be rooted on its class-matched container; if several parents compose it,
   export that root from one function (e.g. `getExportSectionRoot()`).
8. **Doc comment on every method you create or touch.** A new method always
   gets a TSDoc/JSDoc block (`/** ... */`): one line with what it does, plus
   `@param` for each parameter (type, meaning and default) and `@returns`
   when it returns something. When you change a method that already has one,
   check it still matches (params, defaults, behavior) and fix it. Keep it
   above its own method: adding a method next to another one must never leave
   that one's doc orphaned.

## `BaseComponent` root

Components take `(page, root)`. If `pages/base-component.ts` doesn't have a
`root` yet, add it as an optional constructor argument defaulting to
`page.locator('body')`, so existing components (tokens, etc.) keep working:

```ts
export class BaseComponent {
  readonly page: Page;
  readonly root: Locator;

  constructor(page: Page, root?: Locator) {
    this.page = page;
    this.root = root ?? page.locator('body');
    // ...existing locators
  }
}
```

## Writing a component

```ts
import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

export class FillSectionComponent extends BaseComponent {
  readonly addFillButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.addFillButton = root.getByRole('button', { name: 'Add fill' });
  }

  async addFill() {
    await this.addFillButton.click();
  }

  async checkFillCount(count: number) {
    await expect(
      this.root.getByRole('listitem'),
      `Fill section has ${count} fills`,
    ).toHaveCount(count);
  }
}
```

A parent wires its children with scoped roots:

```ts
export class DesignTabComponent extends BaseComponent {
  readonly fill: FillSectionComponent;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.fill = new FillSectionComponent(page, root.getByLabel('Fill section'));
  }
}
```

Locator and method names in these examples are illustrative. When moving code,
copy the real locators from the legacy page object and only re-root them.

## Using it from a spec

Specs on `demoAccountFileTest` (or a fixture that extends it) take the
workspace regions as fixtures, all from one `workspacePage`: `layersTab`,
`assetsTab`, `toolbar`, `canvas`, `designTab`, `prototypeTab` and `inspectTab`.
Sidebar tabs are named after the UI tab, as fixtures and as `leftSidebar` /
`rightSidebar` properties (`layersTab`, `designTab`…). Fixtures stop at the panel or tab level; sections are reached through their
tab, so the call still reads like the UI path:

```ts
demoAccountFileTest(
  qase([1234], 'Add fill to rectangle'),
  async ({ toolbar, layersTab, designTab }) => {
    await toolbar.drawRectangle();
    await layersTab.selectLayer('Rectangle');
    await designTab.fill.addFill();
    await designTab.fill.checkFillCount(1);
  },
);
```

Anything else (the context menu, modals, overlays) comes from the
`workspacePage` fixture: `workspacePage.contextMenu.clickItem('Delete')`.
Never add a fixture per section (`stroke`, `measures`, `export`…) or build
another `WorkspacePage` in the spec.

Specs on a fixture without a file open (e.g. `demoAccountApiFixture`, which
opens one later) build the page themselves: `new WorkspacePage(page)` at file
scope, set in `beforeEach` (the `spec-conventions` skill, §2).

## Where things go

For the workspace region map, target folder tree and where each legacy file's
code moves, read `references/workspace-map.md`. For other areas (dashboard,
admin console) apply the same rule: open Penpot, name the regions you see,
and make each one a component under its page's folder.

When unsure where a method belongs, ask: _which region of the screen does the
user interact with to do this?_ That region's component owns it. If two
regions are involved (drag a layer onto the canvas), the method goes on the
lowest common parent, usually `WorkspacePage`.

## Migrating legacy code

The migration is incremental; every step must leave the suite green.

- **Don't add new locators or methods to any legacy JS page object**: the
  workspace ones (`*-panel-page.js`, `main-page.js`) and every other area too
  (`dashboard-page.js`, `team-page.js`, `profile-page.js`…). Create a TS
  component for that UI region instead (e.g.
  `pages/dashboard/files-grid-component.ts`), even if it's the first one in its
  folder, and expose it from the page that owns the region
  (`DashboardPage.filesGrid`); specs reach it through the page. Constructing
  the component is the only thing the legacy page gains, and its methods go in
  the component. Keep calling existing legacy methods
  where they already do the job. A recent precedent in a legacy file doesn't
  change this.
- **When moving a section out of a legacy class, keep the old API working**:
  the old class constructs the new component and delegates to it, so existing
  specs don't change in the same PR.
- **Move existing components** (`tokens/`, `left-sidebar/`,
  `toolbar/path-editor/path-overlay-component.ts`) into the new tree with plain
  file moves and import updates; don't rewrite them at the same time.
- **Delete a legacy file** only when `grep -r` shows no spec imports it.
- Keep PRs to one region or section at a time, so reviewers can diff the
  moved locators against the originals.
