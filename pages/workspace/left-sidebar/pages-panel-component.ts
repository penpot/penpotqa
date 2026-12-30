import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Pages panel at the top of the left sidebar: its "Pages" title bar, which collapses
 * the list, and the list of pages. Its other actions still live in PagesPanelPage
 * and move here progressively.
 */
export class PagesPanelComponent extends BaseComponent {
  readonly collapseButton: Locator;
  readonly addPageButton: Locator;
  readonly nameInput: Locator;
  readonly selectedPageRow: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.collapseButton = root.getByRole('button', { name: 'Pages', exact: true });
    this.addPageButton = root.getByRole('button', { name: 'Add page' });
    this.nameInput = root.getByRole('textbox');
    this.selectedPageRow = root
      .getByRole('listitem')
      .filter({ has: page.locator('div[class*="sitemap__selected"]') });
  }

  /**
   * Checks the current page's name is in edit mode, as after clicking "Add page":
   * the editor is in the selected row, focused, shows `name` and has it all
   * selected, so typing replaces it.
   * @param name Page name the editor should show.
   */
  async checkPageNameIsInEditMode(name: string) {
    const editor = this.selectedPageRow.getByRole('textbox');
    await expect(editor, `Name of page "${name}" is in edit mode`).toBeFocused();
    await expect(editor, `Name editor shows "${name}"`).toHaveValue(name);
    await expect
      .poll(
        () =>
          editor.evaluate((el: HTMLInputElement) => [
            el.selectionStart,
            el.selectionEnd,
          ]),
        `"${name}" is selected in the name editor`,
      )
      .toEqual([0, name.length]);
  }

  /** Presses Enter in the page name editor, which keeps the name and closes it. */
  async confirmPageName() {
    await this.nameInput.press('Enter');
    await expect(this.nameInput, 'Page name editor is closed').toBeHidden();
  }

  /**
   * Checks whether the pages list is expanded, from the arrow of the "Pages" title
   * bar: down when expanded, right when collapsed. The button has no
   * `aria-expanded`, so the arrow is the only state it shows.
   * @param expanded Whether the list should be expanded (default true).
   */
  async checkPagesListIsExpanded(expanded = true) {
    await expect(
      this.collapseButton.locator(
        `use[href="#icon-arrow-${expanded ? 'down' : 'right'}"]`,
      ),
      `Pages list is ${expanded ? 'expanded' : 'collapsed'}`,
    ).toBeVisible();
  }

  /**
   * Checks the pages list shows exactly these pages, in this order.
   * @param names Page names from top to bottom.
   */
  async checkPageNamesInOrder(names: string[]) {
    await expect(
      this.root.getByTestId('page-name'),
      `Pages list is ${names.join(', ')}`,
    ).toHaveText(names);
  }

  /** Checks the "Add page" button is shown in the title bar. */
  async checkAddPageButtonIsVisible() {
    await expect(this.addPageButton, 'Pages panel shows "Add page"').toBeVisible();
  }

  /**
   * Checks whether a page is shown in the pages list.
   * @param name Page name exactly as shown.
   * @param visible Whether the page should be shown (default true).
   */
  async checkPageIsVisible(name: string, visible = true) {
    const pageRow = this.root
      .getByTestId('page-name')
      .filter({ has: this.page.getByText(name, { exact: true }) });
    visible
      ? await expect(pageRow, `Page "${name}" is shown`).toBeVisible()
      : await expect(pageRow, `Page "${name}" is not shown`).toBeHidden();
  }
}
