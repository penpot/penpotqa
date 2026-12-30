import { expect, type Locator, type Page } from '@playwright/test';
import { MainPage } from '@pages/workspace/main-page';
import { escapeRegExp } from 'helpers/escape-regexp';

export class PagesPanelPage extends MainPage {
  readonly mainPage: MainPage;

  readonly addPageButton: Locator;
  readonly pagesBlock: Locator;
  readonly pagesList: Locator;
  readonly separatorPagesList: Locator;
  readonly firstPageListItem: Locator;
  readonly secondPageListItem: Locator;
  readonly selectedPage: Locator;
  readonly selectedPageItems: Locator;
  readonly pageNameInput: Locator;
  readonly contextMenu: Locator;
  readonly renamePageMenuItem: Locator;
  readonly duplicatePageMenuItem: Locator;
  readonly deletePageMenuItem: Locator;
  readonly deletePagesMenuItem: Locator;
  readonly deletePagesDialogTitle: Locator;
  readonly collapseExpandPagesButton: Locator;
  readonly pageTrashIcon: Locator;
  readonly deletePageOkButton: Locator;

  constructor(page: Page) {
    super(page);
    this.mainPage = new MainPage(page);

    // locators
    this.addPageButton = page.getByRole('button', { name: 'Add page' });
    this.pagesBlock = page.locator('div.main_ui_workspace_sidebar_sitemap__sitemap');
    this.pagesList = this.pagesBlock.getByTestId('page-name');
    this.separatorPagesList = this.pagesBlock.getByTestId('page-separator');
    this.firstPageListItem = this.pagesList.filter({ hasText: /^Page 1$/ });
    this.secondPageListItem = this.pagesList.filter({ hasText: /^Page 2$/ });
    this.selectedPage = page.locator('.main_ui_workspace_sidebar_sitemap__selected');
    this.selectedPageItems = this.pagesBlock
      .getByRole('listitem')
      .filter({ has: this.selectedPage });
    this.pageNameInput = this.pagesBlock.getByRole('textbox');
    this.contextMenu = page.getByTestId('context-menu');
    this.renamePageMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Rename' });
    this.duplicatePageMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Duplicate' });
    this.deletePageMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete' });
    this.deletePagesMenuItem = this.contextMenu
      .getByRole('listitem')
      .filter({ hasText: 'Delete pages' });
    this.deletePagesDialogTitle = page.getByRole('heading', {
      name: 'Delete pages',
    });
    this.collapseExpandPagesButton = page.getByRole('button', {
      name: 'Pages',
      exact: true,
    });
    this.pageTrashIcon = page
      .locator('div[class*="selected"]')
      .getByRole('button', { name: 'Delete page' });
    this.deletePageOkButton = page.getByRole('button', { name: 'Ok' });
  }

  async clickAddPageButton() {
    await this.addPageButton.click();
  }

  /**
   * Returns the row of the pages list whose name is exactly `name`.
   * @param name Page name.
   * @returns The page's row.
   */
  getPageListItemByName(name: string): Locator {
    const escapedName = escapeRegExp(name);
    return this.pagesList.filter({ hasText: new RegExp(`^${escapedName}$`) });
  }

  /**
   * Checks whether the selected row of the pages list (the current page) shows
   * this name. The rows have no `title`, so it reads the name's text.
   * @param name Page name exactly as shown.
   * @param selected Whether that page should be the current one (default true).
   */
  async isPageNameSelected(name: string, selected = true) {
    const selectedName = this.selectedPageItems
      .getByTestId('page-name')
      .filter({ hasText: new RegExp(`^${escapeRegExp(name)}$`) });
    selected
      ? await expect(selectedName, `Page "${name}" is selected`).toBeVisible()
      : await expect(selectedName, `Page "${name}" is not selected`).toBeHidden();
  }

  async isFirstPageAddedToAssetsPanel(added = true) {
    added
      ? await expect(this.firstPageListItem).toBeVisible()
      : await expect(this.firstPageListItem).not.toBeVisible();
  }

  /**
   * Checks the first row of the pages list shows exactly this name.
   * @param name Page name.
   * @param displayed Whether the first row should show it (default true); false
   * checks that no row shows it.
   */
  async isFirstPageNameDisplayed(name: string, displayed = true) {
    displayed
      ? await expect(this.pagesList.nth(0), `First page is "${name}"`).toHaveText(
          name,
        )
      : await expect(this.getPageListItemByName(name)).not.toBeVisible();
  }

  async isSecondPageAddedToAssetsPanel(added = true) {
    added
      ? await expect(this.secondPageListItem).toBeVisible()
      : await expect(this.secondPageListItem).not.toBeVisible();
  }

  /**
   * Checks the second row of the pages list shows exactly this name.
   * @param name Page name.
   * @param displayed Whether the second row should show it (default true); false
   * checks that no row shows it.
   */
  async isSecondPageNameDisplayed(name: string, displayed = true) {
    displayed
      ? await expect(this.pagesList.nth(1), `Second page is "${name}"`).toHaveText(
          name,
        )
      : await expect(this.getPageListItemByName(name)).not.toBeVisible();
  }

  async clickPageByName(name: string) {
    await this.getPageListItemByName(name).click();
    await this.isPageNameSelected(name);
  }

  async reloadUntilPageNameDisplayed(name: string) {
    await expect(async () => {
      await this.page.reload();
      await this.waitForViewportVisible();
      await expect(this.getPageListItemByName(name)).toBeVisible({ timeout: 3000 });
    }, `Page "${name}" should be listed in the Pages panel`).toPass({
      timeout: 60000,
    });
  }

  async shiftClickPageByName(name: string) {
    await this.getPageListItemByName(name).click({ modifiers: ['Shift'] });
  }

  async ctrlClickPageByName(name: string) {
    await this.getPageListItemByName(name).click({ modifiers: ['ControlOrMeta'] });
  }

  async checkSelectedPagesCountIs(number: number) {
    await expect(
      this.selectedPageItems,
      `Selected pages count should be ${number}`,
    ).toHaveCount(number);
  }

  async getCurrentPageId(): Promise<string> {
    return this.getUrlParam(await this.getUrl(), 'page-id');
  }

  async isCurrentPageId(pageId: string, current = true) {
    current
      ? await expect
          .poll(() => this.getCurrentPageId(), `Current page id is ${pageId}`)
          .toBe(pageId)
      : await expect
          .poll(() => this.getCurrentPageId(), `Current page id is not ${pageId}`)
          .not.toBe(pageId);
  }

  async isBulkDeleteContextMenuVisible() {
    await expect(
      this.contextMenu.getByRole('listitem'),
      'Context menu should show a single option',
    ).toHaveCount(1);
    await expect(
      this.deletePagesMenuItem,
      '"Delete pages" option should be visible',
    ).toBeVisible();
  }

  async deleteSelectedPagesViaRightClick(pageNameToRightClick: string) {
    await this.getPageListItemByName(pageNameToRightClick).click({
      button: 'right',
    });
    await this.deletePagesMenuItem.click();
    await this.deletePageOkButton.click();
  }

  async isPageRightClickMenuVisible(visible = true) {
    await this.firstPageListItem.click({ button: 'right' });
    visible
      ? await expect(this.renamePageMenuItem).toBeVisible()
      : await expect(this.renamePageMenuItem).not.toBeVisible();
  }

  async renamePageViaRightClick(newName: string, isFirstPage = true) {
    if (isFirstPage) {
      await this.firstPageListItem.click({ button: 'right' });
    } else {
      await this.secondPageListItem.click({ button: 'right' });
    }
    await this.renamePageMenuItem.click();
    await this.pageNameInput.fill(newName);
    // Enter, not a click on the viewport: on the current page that click can
    // draw a board instead of closing the editor.
    await this.pageNameInput.press('Enter');
    await expect(this.pageNameInput, 'Page name editor is closed').toBeHidden();
  }

  async duplicatePageViaRightClick(isFirstPage = true) {
    if (isFirstPage) {
      await this.firstPageListItem.click({ button: 'right' });
    } else {
      await this.secondPageListItem.click({ button: 'right' });
    }
    await this.duplicatePageMenuItem.click();
  }

  async clickOnPageOnLayersPanel(pageNumber = 1) {
    await this.clickPageByName(`Page ${pageNumber}`);
  }

  async clickCollapseExpandPagesButton() {
    await this.collapseExpandPagesButton.click();
  }

  async deleteSecondPageViaRightClick() {
    await this.secondPageListItem.click({ button: 'right' });
    await this.deletePageMenuItem.click();
    await this.deletePageOkButton.click();
  }

  async deleteSecondPageViaTrashIcon(name: string) {
    await this.getPageListItemByName(name).click();
    await this.pageTrashIcon.click();
    await this.deletePageOkButton.click();
  }

  async checkNamedPagesCountIs(number: number) {
    await expect(this.pagesList).toHaveCount(number);
  }

  async checkSeparatorPagesCountIs(number: number) {
    await expect(this.separatorPagesList).toHaveCount(number);
  }

  async dragSeparatorWithIndexBeyondPage(index: number, pageName: string) {
    const separator = this.separatorPagesList.nth(index);
    const pageRow = this.getPageListItemByName(pageName);
    const box = await pageRow.boundingBox();
    if (!box) throw new Error(`Could not get bounding box for page "${pageName}"`);

    await separator.hover();
    await separator.dragTo(pageRow, {
      sourcePosition: { x: 10, y: 10 },
      targetPosition: { x: 10, y: box.height + 10 },
      force: true,
    });
  }

  async deleteSeparatorWithIndexViaRightClick(index: number) {
    await this.separatorPagesList.nth(index).click({ button: 'right' });
    await this.deletePageMenuItem.click();
    await this.deletePageOkButton.click();
  }
}
