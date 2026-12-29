// Copy to tests/zz-validate-probe.spec.ts, fill in the steps, run it and delete it.
// See .claude/skills/validate-issue/references/test-file.md
import { DashboardPage } from '@pages/dashboard/dashboard-page';
import type { Locator, Page } from '@playwright/test';
import { demoAccountApiFixture as test } from 'fixtures';
import { writeFileSync } from 'fs';

const FILE = process.env.PROBE_FILE!; // .penpot to try
const NAME = process.env.PROBE_NAME!; // its name inside Penpot
const OUT = process.env.PROBE_OUT!; // folder for screenshots and saved data

/** Imports through the dashboard and opens it; fails if Penpot can't open it. */
async function importAndOpen(page: Page) {
  const dashboard = new DashboardPage(page);
  await dashboard.projectOptions.click();
  const chooser = page.waitForEvent('filechooser');
  await dashboard.fileImport.click();
  await (await chooser).setFiles(FILE);
  // Not "Close": it cancels the import
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^accept$/i }).click({ timeout: 30_000 });
  await page.getByText(NAME).first().dblclick();
  const layer = page.getByTestId('layer-row').first();
  const problem = page
    .getByRole('heading', { name: /mismatch|wrong|error/i })
    .first();
  await layer.or(problem).first().waitFor({ timeout: 30_000 });
  if (await problem.isVisible()) {
    throw new Error(`Imported but doesn't open: ${await problem.innerText()}`);
  }
  await page.waitForTimeout(2500);
  await page.keyboard.press('Shift+Digit1'); // zoom to fit
}

const layerRow = (page: Page, parent: Page | Locator, name: string) =>
  parent
    .getByTestId('layer-row')
    .filter({ has: page.getByText(name, { exact: true }) })
    .first();

/** Selects a layer by its path, e.g. ['Case 1 - …', 'Arrow', 'Pointer']. */
async function select(page: Page, path: string[]) {
  let parent: Page | Locator = page;
  for (const name of path.slice(0, -1)) {
    const row = layerRow(page, parent, name);
    const id = ((await row.getAttribute('id')) ?? '').replace('layer-row-', '');
    const children = page
      .locator(`[data-testid^="children-"][data-testid$="${id}"]`)
      .first();
    if (!(await children.isVisible())) {
      await row.getByTestId('toggle-content').first().click();
    }
    await children.waitFor();
    parent = children;
  }
  const name = path[path.length - 1];
  await layerRow(page, parent, name).getByText(name, { exact: true }).click();
  await page.waitForTimeout(1000);
}

async function switchVariant(page: Page, property: string, value: string) {
  const row = page
    .locator('[class*="variant-property-container"]')
    .filter({ has: page.getByTitle(property) });
  await row.getByRole('combobox').click();
  await row.getByRole('listbox').getByText(value, { exact: true }).click();
}

/** Screenshot plus what the server saved, to compare values and not only pixels. */
async function record(page: Page, step: string) {
  await page.waitForTimeout(3500); // the save is debounced
  await page.screenshot({ path: `${OUT}/${step}.png` });
  const fileId = new URL(page.url()).searchParams.get('file-id');
  const response = await page
    .context()
    .request.get(`/api/main/methods/get-file?id=${fileId}`, {
      headers: { accept: 'application/json' },
    });
  if (!response.ok()) throw new Error(`get-file: ${response.status()}`);
  // shapes: data.pagesIndex[<page>].objects
  writeFileSync(`${OUT}/${step}.json`, await response.text());
}

test.describe.configure({ mode: 'parallel' });
for (const renderer of ['wasm', 'svg'] as const) {
  test.describe(renderer, () => {
    test.use({ renderer });

    // One test per case of the issue. Example, from penpot#13911:
    test('case 1', async ({ page }) => {
      test.setTimeout(110_000);
      await importAndOpen(page);
      const board = 'Case 1 - flip only the Pointer';
      await select(page, [board, 'Arrow', 'Pointer']);
      await record(page, `${renderer}-case1-0-start`);
      await page.keyboard.press('Shift+H');
      await record(page, `${renderer}-case1-1-flipped`);
      await select(page, [board, 'Arrow']);
      await switchVariant(page, 'Turn', 'Wide');
      await record(page, `${renderer}-case1-2-wide`);
    });
  });
}
