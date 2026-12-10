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

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.collapseButton = root.getByRole('button', { name: 'Pages', exact: true });
    this.addPageButton = root.getByRole('button', { name: 'Add page' });
  }

  /**
   * Checks whether the pages list is expanded, from the arrow of the "Pages" title
   * bar: down when expanded, right when collapsed.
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

  /** Checks the "Add page" button is shown in the title bar. */
  async checkAddPageButtonIsVisible() {
    await expect(this.addPageButton, 'Pages panel shows "Add page"').toBeVisible();
  }
}
