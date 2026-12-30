const { expect } = require('@playwright/test');

exports.BasePage = class BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.header = page.locator('div[class*="dashboard-title"] h1');
    this.teamModalContainer = page.locator(
      '.main_ui_dashboard_team__modal-team-container',
    );
    this.importModalContainer = page.locator(
      '.main_ui_dashboard_import__modal-container',
    );
    this.successMessage = page.locator(
      'div[class*="shared_notification_pill__type-toast"]',
    );
    this.warningMessageText = this.teamModalContainer.getByRole('alert');
    this.importWarningMessageText = this.importModalContainer.getByRole('alert');
    this.infoMessage = page.locator('div[class*="main_ui_messages__banner"]');
    this.moveButton = page.getByRole('button', { name: 'Move (V)' });
    // The save status has no `title` anymore, only an accessible name.
    this.savedChangesIcon = page.getByLabel('Saved', { exact: true });
    this.unSavedChangesIcon = page.getByLabel('Saving', { exact: true });
    this.viewport = page.locator('div[class*="viewport"] >> nth=0');
    this.resizeHandler = page.locator('div[class*="viewport"] .resize-handler');

    this.modalCancelButton = page.getByRole('button', { name: 'Cancel' });
    this.modalSaveButton = page.getByRole('button', { name: 'Save' });
    this.modalCloseButton = page.getByRole('button', { name: 'Close' });

    //Layer right-click menu items
    this.createdLayer = page.getByTestId('layer-row').first();
    this.layerItem = page.getByTestId('layer-item').first();
    this.copyLayer = page
      .locator('div[class*="viewport"] [class*="viewport-selrect"]')
      .last();
    this.createdBoardTitle = page.getByTestId('viewport').getByText('Board').first();
    this.shapeLabelNameInput = page
      .getByTestId('viewport')
      .getByRole('textbox')
      .last();

    this.deleteLayerMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete' });
    this.hideLayerMenuItem = page.getByRole('listitem').filter({ hasText: 'Hide' });
    this.showLayerMenuItem = page.getByRole('listitem').filter({ hasText: 'Show' });
    this.focusOnLayerMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Focus on' });
    this.transformToPathMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Flatten' });
    this.selectionToBoardMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Selection to board' });
    this.flipVerticalMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Flip vertical' });
    this.flipHorizontalMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Flip horizontal' });
    this.editPathMenuItem = page.getByRole('listitem').filter({ hasText: 'Edit' });
    this.addFlexLayout = page
      .getByRole('listitem')
      .filter({ hasText: 'Add flex layout' });
    this.removeFlexLayout = page
      .getByRole('listitem')
      .filter({ hasText: 'Remove flex layout' });
    this.addGridLayout = page
      .getByRole('listitem')
      .filter({ hasText: 'Add grid layout' });
    this.removeGridLayout = page
      .getByRole('listitem')
      .filter({ hasText: 'Remove grid layout' });
    this.addRowGridLayoutBtn = page.locator('g[class*="grid-plus-button"]').first();
    this.addColumnGridLayoutBtn = page
      .locator('g[class*="grid-plus-button"]')
      .last();
    this.gridLayoutEditor = page.locator('g[class*="grid-layout-editor"]').last();
    this.columnsRowsOnDesignPanel = page
      .getByTestId('inspect-layout-rows')
      .locator('..');
    this.deleteLayerMenuOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete' });
    this.createComponentMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Create component' });
    this.updateMainComponentMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Update main component' });
    this.restoreMainComponentMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Restore main component' });
    this.createMultipleComponentsMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Create multiple components' });
    this.createVariantMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Create variant' });
    this.restoreVariantMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Restore variant' });
    this.clearBoardGuidesMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Clear board guides' });
    this.showInAssetsPanelOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Show in assets panel' });
    this.createAnnotationOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Create annotation' });
    // TODO: to delete, using the BaseComponent method instead
    this.duplicateOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Duplicate' });
    // TODO: to delete, using the BaseComponent method instead
    this.deleteOption = page.getByRole('listitem').filter({ hasText: 'Delete' });
    this.copyOption = page.getByRole('listitem').filter({ hasText: 'Copy' }).first();
    this.pasteOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Paste' })
      .first();
    this.cutOption = page.getByRole('listitem').filter({ hasText: 'Cut' });
    this.groupOption = page.getByRole('listitem').filter({ hasText: 'GroupCtrlG' });
    this.showMainComponentOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Show main component' });
    this.resetOverridesOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Reset overrides' });
    this.detachInstanceOption = page
      .getByRole('listitem')
      .filter({ hasText: 'Detach instance' });
    this.duplicateRowMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Duplicate row' });
    this.addRowAboveMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Add 1 row above' });
    this.addRowBelowMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Add 1 row below' });
    this.deleteRowMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete row' })
      .first();
    this.deleteAndShapesRowMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete row and shapes' });
    this.duplicateColumnMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Duplicate column' });
    this.addColumnLeftMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Add 1 column to the left' });
    this.addColumnRightMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Add 1 column to the right' });
    this.deleteColumnMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete column' })
      .first();
    this.deleteAndShapesColumnMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Delete column and shapes' });
    this.copyPasteAsMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Copy/Paste as ...' });
    this.copyAsCssMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: /^Copy as CSS$/ });
    this.copyAsCssNLayersMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Copy as CSS (nested layers)' });
    this.copyAsTextMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Copy as text' });
    this.copyAsSVGMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: /^Copy as SVG$/ });
    this.copyPropertiesMenuItem = page.getByText('Copy propertiesCtrlAltc');
    this.pastePropertiesMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Paste properties' });
    this.copyLinkMenuItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Copy link' });
    this.acceptCookieButton = page.getByRole('button', { name: 'Accept all' });
    this.renameOption = page.getByRole('listitem').filter({ hasText: 'Rename' });
    this.importErrorMessage = page.locator('div[class*="error-message"]');
    this.detailsButton = page
      .getByRole('alert')
      .getByText('Details', { exact: true });
    this.continueButton = this.page.getByRole('button', {
      name: 'Continue',
    });
    this.addVariantViewportButton = page.locator(
      'g[class*="viewport_widgets__button-add-wrapper"]',
    );
    this.imageCopiedToClipboardMessage = page.getByText(
      'Image copied to the clipboard',
    );
  }

  async clearInput(input) {
    await input.click();
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Delete');
  }

  async clickShortcutCtrlZ() {
    await this.page.keyboard.press('Control+Z');
  }

  async clickShortcutCtrlShiftZ() {
    await this.page.keyboard.press('Control+Shift+Z');
  }

  async clickShortcutCtrlD() {
    await this.page.keyboard.press('Control+D');
  }

  async clickShortcutAltN() {
    await this.page.keyboard.press('Alt+N');
  }

  async reloadPage() {
    await this.page.reload();
  }

  // TODO: to delete, using the BaseComponent method instead
  async clickOnEnter() {
    await this.page.keyboard.press('Enter');
  }

  async clickOnBackspaceAndEnter() {
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.press('Enter');
  }

  async clickOnESC() {
    await this.page.keyboard.press('Escape');
  }

  async clickOnSubtract() {
    await this.page.keyboard.press('NumpadSubtract');
  }

  async clickOnAdd() {
    await this.page.keyboard.press('NumpadAdd');
  }

  /**
   * Checks the page header shows a title, e.g. 'Personal Projects' on the dashboard.
   * @param {string} title Expected header text.
   */
  async isHeaderDisplayed(title) {
    await expect(this.header, `Header is "${title}"`).toHaveText(title, {
      timeout: 20000,
    });
  }

  async isSuccessMessageDisplayed(message) {
    await expect(this.successMessage, `Success message is "${message}"`).toHaveText(
      message,
    );
  }

  async waitSuccessMessageHidden() {
    await this.successMessage.waitFor({ state: 'hidden' });
  }

  async waitInfoMessageHidden() {
    await this.infoMessage.waitFor({ state: 'hidden' });
  }

  async clickMoveButton() {
    await this.moveButton.click({ force: true });
  }

  async waitForUpdateFileRequest() {
    await this.page.waitForResponse(
      (response) =>
        response.url().includes('/api/main/methods/update-file') &&
        response.request().method() === 'POST' &&
        response.status() === 200,
    );
  }

  async waitForChangeIsSaved() {
    await this.savedChangesIcon.waitFor({ state: 'visible', timeout: 20000 });
  }

  async waitForChangeIsUnsaved() {
    await this.unSavedChangesIcon.waitFor({ state: 'visible' });
  }

  async waitForResizeHandlerVisible() {
    await this.resizeHandler.first().waitFor({ state: 'attached' });
    const isVisible = await this.resizeHandler.first().isVisible();
    if (!isVisible) {
      await this.createdLayer.click({ force: true });
    }
    await this.resizeHandler.first().waitFor({ state: 'visible' });
  }

  async waitForViewportVisible(timeout = 30) {
    await this.viewport.waitFor({ state: 'visible', timeout: timeout * 1000 });
  }

  async refreshPage() {
    await this.page.reload();
  }

  async deleteLayerViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.deleteLayerMenuItem.click();
  }

  async clearBoardGuidesViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.clearBoardGuidesMenuItem.click();
  }

  async deleteLayerViaRightClickByName(layerName) {
    const layerSel = this.page.locator('#layers').getByText(layerName).first();
    await layerSel.last().click({ button: 'right', force: true });
    await this.deleteLayerMenuItem.click();
  }

  async hideLayerViaRightClickOnCanvas(title) {
    const boardSel = this.page.locator(
      `//*[@class='frame-title']//../*[text()='${title}']`,
    );
    await boardSel.click({ button: 'right', force: true });
    await this.hideLayerMenuItem.click();
  }

  async focusBoardViaRightClickOnCanvas(title) {
    const boardSel = this.page.locator(
      `span[class*="workspace_sidebar_layer_name"]:has-text("${title}")`,
    );
    await boardSel.click({ button: 'right', force: true });
    await this.focusOnLayerMenuItem.click();
  }

  async focusLayerViaRightClickOnCanvas() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.focusOnLayerMenuItem.click();
  }

  async getLayerSelectorOnLayersTab(layer) {
    return this.page.locator(
      `//*[text()="${layer}"]//parent::div[contains(@class, "element-list-body")]`,
    );
  }

  async focusLayerViaRightClickOnLayersTab(layer) {
    const layerSel = await this.getLayerSelectorOnLayersTab(layer);
    await layerSel.click({ button: 'right', force: true });
    await this.focusOnLayerMenuItem.click();
  }

  async hideLayerViaRightClickOnLayersTab(layer) {
    const layerSel = await this.getLayerSelectorOnLayersTab(layer);
    await layerSel.click({ button: 'right', force: true });
    await this.hideLayerMenuItem.click();
  }

  async unHideLayerViaRightClickOnLayersTab(layer) {
    const layerSel = await this.getLayerSelectorOnLayersTab(layer);
    await layerSel.click({ button: 'right', force: true });
    await this.showLayerMenuItem.click();
  }

  async transformToPathViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.transformToPathMenuItem.click();
  }

  async selectionToBoardViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.selectionToBoardMenuItem.click();
  }

  async createComponentViaRightClick() {
    const layerSel = this.page.locator(
      'div[class*="viewport"] [class*="viewport-selrect"]',
    );
    await layerSel.last().waitFor({ state: 'visible', timeout: 10000 });
    await layerSel.last().waitFor({ state: 'attached', timeout: 10000 });
    await layerSel.last().click({ button: 'right', force: true });
    await this.createComponentMenuItem.waitFor({ state: 'visible', timeout: 10000 });
    await this.createComponentMenuItem.click();
  }

  async createComponentViaRightClickFromLayerByName(name) {
    const layerSel = this.layerItem.getByText(name, { exact: true });
    await layerSel.last().click({ button: 'right' });
    await this.createComponentMenuItem.waitFor({ state: 'visible' });
    await this.createComponentMenuItem.click();
  }

  async createVariantViaRightClick() {
    const layerSel = this.page.locator(
      'div[class*="viewport"] [class*="viewport-selrect"]',
    );
    await layerSel.last().click({ button: 'right', force: true });
    await this.createVariantMenuItem.click();
  }

  async flipVerticalViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.flipVerticalMenuItem.click();
  }

  async flipHorizontalViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.flipHorizontalMenuItem.click();
  }

  async openNodesPanelViaRightClick() {
    await this.createdLayer.click({ button: 'right', force: true });
    await this.editPathMenuItem.click();
  }

  async addFlexLayoutViaRightClick() {
    await this.createdBoardTitle.click({ button: 'right', force: true });
    await this.addFlexLayout.click();
  }

  async addFlexLayoutViaRightClickForNComponent(n) {
    const board = this.page.locator(`g[class="frame-title"] div >> nth=${n}`);
    await board.click({ button: 'right', force: true });
    await this.addFlexLayout.click();
  }

  async removeFlexLayoutViaRightClick() {
    await this.createdBoardTitle.click({ button: 'right', force: true });
    await this.removeFlexLayout.click();
  }

  async addGridLayoutViaRightClick() {
    await this.createdBoardTitle.click({ button: 'right', force: true });
    await this.addGridLayout.click();
  }
  async removeGridLayoutViaRightClick() {
    await this.createdBoardTitle.click({ button: 'right', force: true });
    await this.removeGridLayout.click();
  }

  async addRowGridLayoutBtnClick() {
    await this.addRowGridLayoutBtn.click();
  }

  async addColumnGridLayoutBtnClick() {
    await this.addColumnGridLayoutBtn.click();
  }

  async addColumnsGridLayout(count) {
    for (let i = 0; i < count; i++) {
      await this.addRowGridLayoutBtn.click();
    }
  }

  async showMainComponentViaRightClick() {
    await this.copyLayer.click({ button: 'right', force: true });
    await this.showMainComponentOption.click();
  }

  async resetOverridesViaRightClick() {
    await this.copyLayer.click({ button: 'right', force: true });
    await this.resetOverridesOption.click();
  }

  async renameCreatedBoardViaRightClick() {
    await this.createdBoardTitle.click({ button: 'right', force: true });
    await this.renameOption.click();
  }

  /**
   * Accepts the cookie-consent banner, if shown. Retries the whole
   * click-then-confirm-gone cycle instead of a single click — * under heavy parallel load (many browsers loading the same page at once)
   * a still-loading page image can intercept the click for longer than a
   * single click's own actionability retries allow, failing the test even
   * though the banner reliably goes away moments later on its own.
   */
  async acceptCookie() {
    await expect(async () => {
      if (await this.acceptCookieButton.isVisible()) {
        await this.acceptCookieButton.click({ timeout: 5000 });
      }
      await expect(this.acceptCookieButton).not.toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 30000 });
  }

  async gotoLink(link) {
    await this.page.goto(link);
  }

  async getUrl() {
    return this.page.url();
  }

  async makeBadUrl(url) {
    return url.replace(/(file-id=).../, '$1555');
  }

  async getUrlParam(url, param) {
    return new URLSearchParams(url.split('?')[1]).get(param) ?? '';
  }

  async makeBadDashboardUrl(url) {
    return url.replace(/(\&team-id=).../, '$1555');
  }

  async typeNameForShapeLabel(newName) {
    await this.shapeLabelNameInput.fill(newName);
  }

  async typeNameShapeLabelAndEnter(newName) {
    await this.typeNameForShapeLabel(newName);
    await this.clickOnEnter();
  }

  async clickShortcutCtrlAltC() {
    await this.page.keyboard.press('Control+Alt+C');
  }

  /** Ctrl+Shift+Alt+V */
  async pressDistributeVerticalSpacingShortcut() {
    await this.page.keyboard.press('Control+Shift+Alt+V');
  }

  async clickShortcutCtrlAltV() {
    await this.page.keyboard.press('Control+Alt+V');
  }

  async clickShortcutShiftAltC() {
    await this.page.keyboard.press('ShiftLeft+Alt+C');
  }

  // TODO: to delete, using the BaseComponent method instead
  async closeModalWindow() {
    await this.modalCloseButton.last().click();
  }

  // TODO: to delete, using the BaseComponent method instead
  async clickOnCancelButton() {
    await this.modalCancelButton.click();
  }

  async clickOnVariantsTitle(name) {
    await this.page.getByTestId('viewport').getByText(name).first().click();
  }

  async clickOnAddVariantViewportButton() {
    await this.addVariantViewportButton.first().click();
  }

  /**
   * Emulates the operating system's color scheme, which the "System theme" UI
   * theme follows.
   * @param {'dark' | 'light'} scheme
   */
  async emulateSystemColorScheme(scheme) {
    await this.page.emulateMedia({ colorScheme: scheme });
  }

  /**
   * Checks the theme applied to the UI, on any screen, by the class Penpot sets
   * on <body> ("default" for dark, "light" for light).
   * @param {'dark' | 'light'} theme Expected theme.
   */
  async checkAppliedTheme(theme) {
    // <body> has no role or test id; Penpot puts the theme class on it
    await expect(
      this.page.locator('body'),
      `UI uses the ${theme} theme`,
    ).toContainClass(theme === 'dark' ? 'default' : 'light');
  }
};
