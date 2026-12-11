import { type Locator, type Page, expect } from '@playwright/test';
import { BaseComponent } from '@pages/base-component';
import { TokensPage } from '@pages/workspace/tokens/tokens-base-page';
import {
  MainToken,
  MainTokensComponent,
} from '@pages/workspace/tokens/token-components/main-tokens-component';
import {
  TypographyTokensComponent,
  TypographyToken,
} from '@pages/workspace/tokens/token-components/typography-tokens-component';
import {
  ShadowTokensComponent,
  ShadowToken,
} from '@pages/workspace/tokens/token-components/shadow-tokens-component';

export enum TokenClass {
  Color = 'Color',
  BorderRadius = 'Border Radius',
  Dimension = 'Dimension',
  FontFamily = 'Font Family',
  FontSize = 'Font Size',
  FontWeight = 'Font Weight',
  LetterSpacing = 'Letter Spacing',
  Number = 'Number',
  Opacity = 'Opacity',
  Rotation = 'Rotation',
  Sizing = 'Sizing',
  Spacing = 'Spacing',
  StrokeWidth = 'Stroke Width',
  TextCase = 'Text Case',
  TextDecoration = 'Text Decoration',
  Typography = 'Typography',
  Shadow = 'Shadow',
}

export interface BasicTokenData {
  name: string;
  description?: string;
}

export type TokensGroupContextMenuItem = 'Rename' | 'Duplicate' | 'Delete';

/**
 * Represents a token group node in the token tree.
 * Extends BasicTokenData so that `name` holds the group path segment (e.g. 'primary').
 * The optional `parent` field models nested group hierarchies and can be left unset
 * when the test only needs to reference a top-level group.
 */
export interface TokenGroupData extends BasicTokenData {
  parent?: TokenGroupData;
}

/**
 * Builds the full dot-separated path for a token or group segment from the provided
 * `name` and the `TokenGroupData` parent chain.
 */
export const buildTokenPath = (name: string, parent?: TokenGroupData): string =>
  parent ? `${buildTokenPath(parent.name, parent.parent)}.${name}` : name;

export class TokensComponent {
  readonly page: Page;
  readonly baseComp: BaseComponent;
  readonly mainTokensComp: MainTokensComponent;
  readonly typoTokensComp: TypographyTokensComponent;
  readonly shadowTokensComp: ShadowTokensComponent;
  readonly tokenSideBar: Locator;
  readonly invalidToken: Locator;
  readonly tokenContextMenu: Locator;
  readonly editTokenMenuItem: Locator;
  readonly tokenDescriptionInput: Locator;
  readonly tokenNameInput: Locator;
  readonly duplicateTokenMenuItem: Locator;
  readonly deleteTokenMenuItem: Locator;
  readonly expandTokensButton: Locator;
  readonly remapTokenModal: Locator;
  readonly remapTokensButton: Locator;
  readonly dontRemapButton: Locator;
  readonly tokenGroupName: Locator;
  readonly tokensPage: TokensPage;
  readonly createTokenModal: Locator;
  readonly errorHintMessage: Locator;
  readonly tokensGroupContextMenu: Locator;
  readonly renameModal: Locator;
  readonly renameButton: Locator;
  readonly renameInput: Locator;
  readonly duplicateModal: Locator;
  readonly duplicateButton: Locator;
  readonly duplicateInput: Locator;

  constructor(page: Page, tokensPage: TokensPage) {
    this.page = page;
    this.tokensPage = tokensPage;
    this.baseComp = new BaseComponent(page);
    this.typoTokensComp = new TypographyTokensComponent(page);
    this.mainTokensComp = new MainTokensComponent(page);
    this.shadowTokensComp = new ShadowTokensComponent(page);
    this.tokenSideBar = page.getByTestId('tokens-sidebar');
    this.createTokenModal = this.mainTokensComp.createTokenModal;
    this.tokenContextMenu = page.getByTestId('tokens-context-menu-for-token');
    this.invalidToken = page.getByRole('button', {
      name: /^Missing (token )?references?\b/,
    });
    this.tokenDescriptionInput = page.getByPlaceholder('Description');
    this.tokenNameInput = this.createTokenModal.getByLabel('Name', { exact: true });
    this.duplicateTokenMenuItem = this.tokenContextMenu
      .getByRole('listitem')
      .filter({ hasText: 'Duplicate  token' });
    this.deleteTokenMenuItem = this.tokenContextMenu
      .getByRole('listitem')
      .filter({ hasText: 'Delete token' });
    this.expandTokensButton = this.tokenSideBar
      .locator('[class*="layer-button-wrapper"]')
      .getByRole('button');
    this.editTokenMenuItem = this.tokenContextMenu
      .getByRole('listitem')
      .filter({ hasText: 'Edit token' });
    this.remapTokenModal = page.getByTestId('token-remapping-modal');
    this.remapTokensButton = this.remapTokenModal.getByRole('button', {
      name: 'Remap tokens',
    });
    this.dontRemapButton = this.remapTokenModal.getByRole('button', {
      name: /don.?t remap/i,
    });
    this.tokenGroupName = this.tokenSideBar.locator('[class*="layer-button-name"]');
    this.errorHintMessage = page.locator(
      '.main_ui_ds_controls_utilities_hint_message__hint-message-text',
    );

    // Tokens Group Context Menu
    this.tokensGroupContextMenu = page.getByTestId(
      'tokens-context-menu-for-token-node',
    );

    // Rename Modal Locators
    this.renameModal = page
      .getByTestId('token-rename-node-modal')
      .filter({ hasText: 'Rename tokens group' });
    this.renameButton = this.renameModal.getByRole('button', { name: 'Rename' });
    this.renameInput = this.renameModal.getByRole('textbox');

    // Duplicate Modal Locators
    this.duplicateModal = page
      .getByTestId('token-rename-node-modal')
      .filter({ hasText: 'Duplicate tokens group' });
    this.duplicateButton = this.duplicateModal.getByRole('button', {
      name: 'Duplicate',
    });
    this.duplicateInput = this.duplicateModal.getByRole('textbox');
  }

  private getTokensGroupContextMenuOptions(
    tokensGroupMenuItem: TokensGroupContextMenuItem,
  ): Locator {
    return this.tokensGroupContextMenu.getByRole('button', {
      name: `${tokensGroupMenuItem}`,
    });
  }

  getTokenSection(tokenClass: TokenClass): Locator {
    const id =
      tokenClass === TokenClass.Dimension
        ? 'dimensions'
        : tokenClass.toLowerCase().replace(/\s+/g, '-');
    return this.page.getByTestId(`section-${id}`);
  }

  private getAddTokenButton(tokenClass: TokenClass): Locator {
    return this.page.getByRole('button', { name: `Add token: ${tokenClass}` });
  }

  private getTokenTreeButton(tokenClass: TokenClass): Locator {
    // the token count suffix (e.g. " 3") is only rendered once the section has tokens
    return this.tokenSideBar
      .getByRole('button', { name: new RegExp(`^${tokenClass}( \\d+)?$`) })
      .first();
  }

  private async fillTokenData(
    token:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.fillTokenName(token.name);

    if (token.description !== undefined) {
      await this.tokenDescriptionInput.fill(token.description);
    }

    if (token.class === TokenClass.Typography) {
      await this.typoTokensComp.fillTokenData(token);
    } else if (token.class === TokenClass.Shadow) {
      await this.shadowTokensComp.fillShadowTokenData(
        token as ShadowToken<TokenClass>,
      );
    } else {
      await this.mainTokensComp.fillTokenData(token);
    }
  }

  async fillTokenName(name: string) {
    await this.tokenNameInput.fill(name);
  }

  async fillTokenValue(value: string) {
    await this.mainTokensComp.tokenValueInput.fill(value);
  }

  async clearTokenValue() {
    await this.mainTokensComp.tokenValueInput.clear();
  }

  /**
   * Checks the value of the Description field of the token modal.
   * @param description - Expected description.
   */
  async checkTokenDescriptionHasValue(description: string) {
    await expect(
      this.tokenDescriptionInput,
      `Token description is "${description}"`,
    ).toHaveValue(description);
  }

  async clickOnTokenDescription() {
    await this.tokenDescriptionInput.click();
  }

  async clickOnTokenNameInput() {
    await this.tokenNameInput.click();
  }

  /**
   * Opens the context menu of a token pill. The mouse is then moved away, so the
   * pill tooltip (large for composite tokens such as Typography) closes and
   * doesn't cover the menu items.
   * @param name - Token name, as shown on its pill.
   */
  async rightClickOnTokenWithName(name: string) {
    await this.page
      .getByRole('button')
      .locator(`span[aria-label="${name}"]`)
      .click({ button: 'right', force: true });
    await expect(
      this.tokenContextMenu,
      'Token context menu is visible',
    ).toBeVisible();
    await this.closeTokenTooltip();
  }

  /** Moves the mouse to a neutral corner and waits for any token tooltip to close. */
  async closeTokenTooltip() {
    await this.page.mouse.move(0, 0);
    await expect(
      this.page.getByRole('tooltip'),
      'Token tooltip is closed',
    ).toBeHidden();
  }

  async clickOnAddTokenAndFillData(
    token:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.clickOnAddTokenButton(token);
    await this.fillTokenData(token);
  }

  async clickOnAddTokenButton(
    token:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    const addTokenButton = this.getAddTokenButton(token.class);
    await addTokenButton.click();
  }

  async createTokenViaAddButtonAndSave(
    token:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.clickOnAddTokenAndFillData(token);
    await this.baseComp.modalSaveButton.click();
  }

  async createTokenViaAddButtonAndEnter(
    token:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.clickOnAddTokenAndFillData(token);
    await expect(this.baseComp.modalSaveButton).toBeEnabled();
    await this.baseComp.clickOnEnter();
  }

  async isSaveButtonDisabled() {
    await expect(
      this.baseComp.modalSaveButton,
      `Save button is disabled`,
    ).toBeDisabled();
  }

  async isSaveButtonEnabled() {
    await expect(
      this.baseComp.modalSaveButton,
      `Save button is enabled`,
    ).toBeEnabled();
  }

  async isCreateTokenModalClosed() {
    await expect(this.createTokenModal).not.toBeVisible();
  }

  async rightClickOnTokenGroup(group: TokenGroupData) {
    await this.page
      .getByRole('button', { name: group.name, exact: true })
      .click({ button: 'right' });
  }

  async selectTokenGroupContextMenuItem(
    group: TokenGroupData,
    option: TokensGroupContextMenuItem,
  ) {
    await this.rightClickOnTokenGroup(group);
    await this.getTokensGroupContextMenuOptions(option).click();
  }

  async deleteTokenGroup(group: TokenGroupData) {
    await this.selectTokenGroupContextMenuItem(group, 'Delete');
  }

  async renameTokenGroup(group: TokenGroupData, newName: string) {
    await this.selectTokenGroupContextMenuItem(group, 'Rename');
    await this.renameInput.fill(newName);
    await this.renameButton.click();
  }

  async duplicateTokenGroup(group: TokenGroupData, newName: string) {
    await this.selectTokenGroupContextMenuItem(group, 'Duplicate');
    await this.duplicateInput.fill(newName);
    await this.duplicateButton.click();
  }

  /**
   * Opens the edit modal of a token from its context menu.
   * @param updatedToken - Token to edit; only its `name` is used to find the pill.
   */
  async clickEditToken(
    updatedToken:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.rightClickOnTokenWithName(updatedToken.name);
    await this.editTokenMenuItem.click();
    await expect(this.createTokenModal, 'Edit token modal is visible').toBeVisible();
  }

  /**
   * Opens the edit modal of a token and fills it with the new data, without saving.
   * @param updatedToken - Token name (to find the pill) and the values to fill.
   */
  async editTokenViaRightClickByName(
    updatedToken:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.clickEditToken(updatedToken);
    await this.fillTokenData(updatedToken);
  }

  /**
   * Edits a token from its context menu and clicks Save.
   * @param updatedToken - Token name (to find the pill) and the values to fill.
   */
  async editTokenViaRightClickAndSave(
    updatedToken:
      TypographyToken<TokenClass> | ShadowToken<TokenClass> | MainToken<TokenClass>,
  ) {
    await this.editTokenViaRightClickByName(updatedToken);
    await this.baseComp.modalSaveButton.click();
  }

  async isTokenVisibleWithName(name: string, visible = true) {
    const token = this.page
      .getByRole('button')
      .locator(`span[aria-label="${name}"]`);
    visible
      ? await expect(token, `Token "${name}" is visible`).toBeVisible()
      : await expect(token, `Token "${name}" is not visible`).not.toBeVisible();
  }

  async clickOnTokenWithName(name: string) {
    await this.page
      .getByRole('button')
      .locator(`span[aria-label="${name}"]`)
      .click();
  }

  /**
   * Clicks a visible token to apply it to the currently selected shape and
   * checks that it is applied.
   */
  async applyTokenToSelectedShape(name: string) {
    await this.clickOnTokenWithName(name);
    await this.tokensPage.waitForChangeIsSaved();
    await this.isTokenAppliedWithName(name);
  }

  /**
   * Checks whether a token pill shows as applied to the current selection.
   * @param name - Token name, as shown on its pill.
   * @param applied - `true` (default) to expect it applied, `false` to expect it not.
   */
  async isTokenAppliedWithName(name: string, applied = true) {
    const token = this.page.locator(
      `button[class*="token-pill-applied"] span[aria-label="${name}"]`,
    );
    applied
      ? await expect(token, `Token "${name}" is applied`).toBeVisible()
      : await expect(token, `Token "${name}" is not applied`).not.toBeVisible();
  }

  async isTokenDisabledWithName(name: string, disabled = true) {
    const token = this.page.locator(
      `button[class*="token-pill-disabled"] span[aria-label="${name}"]`,
    );
    disabled
      ? await expect(token).toBeVisible()
      : await expect(token).not.toBeVisible();
  }

  /**
   * Verifies that the menu item with the given name is selected in the
   * token's context menu.
   *
   * @param tokenName - Display name of the token to right-click.
   * @param itemName - Exact display name of the menu item to check.
   */
  async isMenuItemWithNameSelected(tokenName: string, itemName: string) {
    await this.rightClickOnTokenWithName(tokenName);

    const escaped = itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const menuItem = this.tokenContextMenu
      .getByRole('listitem')
      .getByText(itemName)
      .filter({ hasText: new RegExp(`^${escaped}$`) })
      .locator('xpath=ancestor::li[1]');

    await expect(menuItem, `Menu item "${itemName}" is selected`).toHaveClass(
      /selected/,
    );
  }

  /**
   * Verifies that the sub-menu item with the given name is selected,
   * within the sub-menu revealed by hovering `subMenuName`.
   *
   * @param tokenName - Display name of the token to right-click.
   * @param subMenuName - Display name of the top-level submenu item to hover
   *   in order to reveal the nested item list.
   * @param itemName - Exact display name of the submenu item to check.
   */
  async isSubMenuItemWithNameSelected(
    tokenName: string,
    subMenuName: string,
    itemName: string,
  ) {
    await this.rightClickOnTokenWithName(tokenName);

    const subMenu = this.tokenContextMenu
      .getByRole('listitem')
      .filter({ hasText: subMenuName });
    await subMenu.hover();

    const escaped = itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const menuItem = subMenu
      .getByRole('listitem')
      .getByText(itemName)
      .filter({ hasText: new RegExp(`^${escaped}$`) })
      .locator('xpath=ancestor::li[1]');

    await expect(
      menuItem,
      `Sub-menu item "${itemName}" is selected under "${subMenuName}"`,
    ).toHaveClass(/selected/);
  }

  /**
   * Returns the "All" option row of a section in the open token context menu.
   *
   * The "All" option row is the only row per section that carries the hint
   * span (e.g. "Size"); Width/Height rows don't have it. Filtering by the hint
   * text alone relies on that DOM assumption, so callers should also check the
   * row's text includes "All" to catch a DOM/structure change instead of
   * silently matching the wrong row.
   *
   * @param sectionName - Exact display name of the section (e.g. "Radius").
   * @returns Locator for the section's "All" <li> row.
   */
  private getAllMenuItemWithSectionName(sectionName: string): Locator {
    const escaped = sectionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.tokenContextMenu
      .locator('.main_ui_workspace_tokens_management_context_menu__menu-item-hint')
      .filter({ hasText: new RegExp(`^${escaped}$`) })
      .locator('xpath=ancestor::li[1]');
  }

  /**
   * Clicks the "All" option of a section in the already open token context
   * menu. When the token is applied that option is ticked, so clicking it
   * unapplies the token from the selected shape.
   *
   * @param sectionName - Exact display name of the section (e.g. "Radius").
   */
  async clickAllMenuItemWithSectionName(sectionName: string) {
    const sectionItem = this.getAllMenuItemWithSectionName(sectionName);
    await expect(
      sectionItem,
      `Section "${sectionName}" row is the "All" option`,
    ).toContainText('All');
    await sectionItem.click();
    await this.tokensPage.waitForChangeIsSaved();
  }

  /**
   * Verifies that the "All" option is selected for a given section directly
   * in the token's context menu (no submenu hover required).
   *
   * @param tokenName - Display name of the token to right-click.
   * @param sectionName - Exact display name of the section to check
   *   (e.g. "Size"). Matched exactly, not as a substring, since section
   *   labels can be substrings of each other (e.g. "Size" vs "Min. size").
   */
  async isAllMenuItemWithSectionNameSelected(
    tokenName: string,
    sectionName: string,
  ) {
    await this.rightClickOnTokenWithName(tokenName);

    const sectionItem = this.getAllMenuItemWithSectionName(sectionName);

    await expect(
      sectionItem,
      `Section "${sectionName}" row is the "All" option`,
    ).toContainText('All');

    await expect(
      sectionItem,
      `All is selected for section item "${sectionName}"`,
    ).toHaveClass(/selected/);
  }

  /**
   * Verifies that the "All" option is selected for a given section within a
   * token's right-click context submenu.
   *
   * Flow:
   * 1. Right-clicks the token identified by `tokenName` to open its context menu.
   * 2. Hovers the submenu item identified by `subMenuName` to reveal its nested submenu.
   * 3. Locates the section (identified by `sectionName`, e.g. "Size", "Min. size")
   *    within that submenu and asserts its containing <li> has the `selected` class.
   *
   * @param tokenName - Display name of the token to right-click, to open its context menu.
   * @param subMenuName - Display name of the top-level submenu item to hover
   *   (e.g. a category like "Sizing") in order to reveal its nested section list.
   * @param sectionName - Exact display name of the section to check
   *   (e.g. "Size", "Min. size", "Max. size"). Matched exactly, not as a substring.
   *
   * @throws Fails the test (via `expect`) if the "All" option's <li> for the
   *   given section does not have the `selected` class within the timeout.
   */
  async isAllSubMenuItemWithSectionNameSelected(
    tokenName: string,
    subMenuName: string,
    sectionName: string,
  ) {
    await this.rightClickOnTokenWithName(tokenName);

    const subMenu = this.tokenContextMenu
      .getByRole('listitem')
      .filter({ hasText: subMenuName });
    await subMenu.hover();

    const escaped = sectionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Same DOM assumption as isAllMenuItemWithSectionNameSelected: the hint
    // span only appears on the "All" row of a section. Assert it explicitly
    // rather than relying on it implicitly.
    const sectionItem = subMenu
      .locator('.main_ui_workspace_tokens_management_context_menu__menu-item-hint')
      .filter({ hasText: new RegExp(`^${escaped}$`) })
      .locator('xpath=ancestor::li[1]');

    await expect(
      sectionItem,
      `Section "${sectionName}" row is the "All" option`,
    ).toContainText('All');

    await expect(
      sectionItem,
      `All is selected for section item "${sectionName}"`,
    ).toHaveClass(/selected/);
  }

  async isMenuItemVisible(tokenName: string, itemName: string, visible = true) {
    await this.rightClickOnTokenWithName(tokenName);
    const item = this.page
      .getByTestId('tokens-context-menu-for-token')
      .getByRole('listitem')
      .locator(`[class*="item-text"]`)
      .filter({ hasText: new RegExp(`^${itemName}$`) });
    visible
      ? await expect(item).toBeVisible()
      : await expect(item).not.toBeVisible();
  }

  async isDeleteTokenMenuItemVisible() {
    await expect(this.deleteTokenMenuItem).toBeVisible();
  }

  async deleteToken(tokenName: string) {
    await this.rightClickOnTokenWithName(tokenName);
    await this.isDeleteTokenMenuItemVisible();
    await this.deleteTokenMenuItem.click();
  }

  /**
   * Hover a token pill and check the text of its tooltip. Token pills show a
   * design-system tooltip (role="tooltip") instead of a native `title`.
   * A multi-line string is checked line by line, since the tooltip renders
   * some lines side by side (e.g. "Name: …" next to "Original value: …").
   */
  async checkTokenTooltip(tokenLocator: Locator, text: string | RegExp) {
    await tokenLocator.hover();
    const tooltip = this.page.getByRole('tooltip');
    if (text instanceof RegExp) {
      await expect(tooltip, `Token tooltip matches ${text}`).toHaveText(text);
    } else {
      for (const line of text.split('\n')) {
        await expect(tooltip, `Token tooltip contains "${line}"`).toContainText(
          line,
        );
      }
    }
    // Move away so the tooltip closes and doesn't cover the next interaction.
    await this.closeTokenTooltip();
  }

  async checkAppliedTokenTitle(text: string) {
    await this.checkTokenTooltip(
      this.page.locator('button[class*="token-pill-applied"]'),
      text,
    );
  }

  /**
   * Like checkAppliedTokenTitle, but scoped to a single token class section
   * (avoids ambiguity when more than one token class has an applied pill for
   * the current selection) and matched against a pattern rather than the
   * full tooltip text, for composite tokens (e.g. Typography) where only one
   * sub-value is relevant to the assertion.
   */
  async checkAppliedTokenTitleForClass(tokenClass: TokenClass, pattern: RegExp) {
    await this.checkTokenTooltip(
      this.getTokenSection(tokenClass).locator(
        'button[class*="token-pill-applied"]',
      ),
      pattern,
    );
  }

  /**
   * Token pill by its full token name. The pill's accessible name ends with the
   * token name and may be prefixed by a state label (e.g. "Missing reference").
   */
  getTokenPillByName(tokenName: string): Locator {
    const escaped = tokenName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.page.getByRole('button', {
      name: new RegExp(`(^|\\s)${escaped}$`),
    });
  }

  async checkTokenTitle(tokenName: string, text: string) {
    await this.checkTokenTooltip(this.getTokenPillByName(tokenName), text);
  }

  /** Checks the open token context menu lists these items. */
  async areContextMenuItemsVisible(itemNames: string[]) {
    for (const itemName of itemNames) {
      await expect(
        this.tokenContextMenu.getByText(itemName, { exact: true }),
        `Token context menu shows "${itemName}"`,
      ).toBeVisible();
    }
  }

  async selectMenuItem(tokenName: string, itemName: string) {
    await this.rightClickOnTokenWithName(tokenName);
    await this.page
      .getByTestId('tokens-context-menu-for-token')
      .getByRole('listitem')
      .filter({ hasText: new RegExp(`^${itemName}$`) })
      .click();
  }

  async checkInvalidTokenCount(count: number) {
    await expect(this.invalidToken).toHaveCount(count);
  }

  async expandAllTokens() {
    await expect(this.expandTokensButton.first()).toBeVisible();
    const count = await this.expandTokensButton.count();
    for (let i = count - 1; i >= 0; i--) {
      const button = this.expandTokensButton.nth(i);
      if ((await button.getAttribute('aria-expanded')) === 'false') {
        await button.click();
      }
    }
  }

  /**
   * Expands a token type section in the Tokens panel and checks it is expanded.
   * Retries the click: right after an import the section can re-render collapsed
   * and drop the first one.
   */
  async expandTokenByName(tokenClass: TokenClass) {
    const tokenTreeButton = this.getTokenTreeButton(tokenClass);
    await expect(async () => {
      if ((await tokenTreeButton.getAttribute('aria-expanded')) !== 'true') {
        await tokenTreeButton.click();
      }
      await expect(tokenTreeButton).toHaveAttribute('aria-expanded', 'true', {
        timeout: 2000,
      });
    }, `Token section "${tokenClass}" is expanded`).toPass();
  }

  async isRemapTokenModalVisible() {
    await expect(this.remapTokenModal).toBeVisible();
  }

  async clickRemapTokensButton() {
    await this.remapTokensButton.click();
  }

  async isTokenSingleSegment(name: string) {
    const nameWrapper = this.page.getByRole('button', { name }).locator('span');
    await expect(nameWrapper).not.toHaveClass(/divided/);
    await expect(nameWrapper).toHaveText(name);
    await expect(nameWrapper.locator('span')).toHaveCount(0);
  }

  async isTokenGroupVisible(group: TokenGroupData, visible = true) {
    const groupLocator = this.tokenGroupName.filter({
      hasText: new RegExp(`^${group.name}$`),
    });
    visible
      ? await expect(
          groupLocator,
          `Token group "${group.name}" is visible`,
        ).toBeVisible()
      : await expect(
          groupLocator,
          `Token group "${group.name}" is not visible`,
        ).not.toBeVisible();
  }

  /**
   * Returns the button that expands or collapses a token group.
   * @param group Group whose button is returned.
   * @returns The group's button.
   */
  private getTokenGroupButton(group: TokenGroupData): Locator {
    return this.tokenSideBar.getByRole('button', { name: group.name, exact: true });
  }

  /**
   * Returns the container of a token group's children, the one its button controls.
   * @param group Group whose children are returned.
   * @returns The container that holds the group's pills and subgroups.
   */
  private async getTokenGroupChildren(group: TokenGroupData): Promise<Locator> {
    const groupButton = this.getTokenGroupButton(group);
    await expect(
      groupButton,
      `Group "${group.name}" controls a children container`,
    ).toHaveAttribute('aria-controls', /.+/);
    const childrenContainerId = await groupButton.getAttribute('aria-controls');
    return this.tokenSideBar.locator(`[id="${childrenContainerId}"]`);
  }

  /**
   * Checks whether a token pill is shown inside a group.
   * @param group Group that should hold the pill.
   * @param tokenName Full token name, e.g. 'primary.small'.
   * @param visible Whether the pill should be shown (default true).
   */
  async isTokenVisibleInGroup(
    group: TokenGroupData,
    tokenName: string,
    visible = true,
  ) {
    const token = (await this.getTokenGroupChildren(group)).getByRole('button', {
      name: tokenName,
    });
    visible
      ? await expect(token).toBeVisible()
      : await expect(token).not.toBeVisible();
  }

  /**
   * Checks whether a pill inside a group shows a token name's last segment.
   * @param group Group that should hold the pill.
   * @param segment Last segment of the token name, e.g. 'small'.
   * @param visible Whether the segment should be shown (default true).
   */
  async isLastSegmentVisibleInGroup(
    group: TokenGroupData,
    segment: string,
    visible = true,
  ) {
    const lastSegment = (await this.getTokenGroupChildren(group))
      .locator('span[class*="last-name-wrapper"]')
      .filter({ hasText: segment });
    visible
      ? await expect(lastSegment).toBeVisible()
      : await expect(lastSegment).not.toBeVisible();
  }

  async isTokenGroupCount(group: TokenGroupData, count: number) {
    await expect(
      this.tokenGroupName.filter({ hasText: new RegExp(`^${group.name}$`) }),
      `Token group "${group.name}" has ${count}`,
    ).toHaveCount(count);
  }

  /**
   * Checks the token count shown next to a token type's section title.
   * @param tokenClass Token type, e.g. TokenClass.BorderRadius.
   * @param count Expected number of tokens.
   */
  async checkTokenSectionHasCount(tokenClass: TokenClass, count: number) {
    await expect(
      this.getTokenSection(tokenClass).getByRole('button', {
        name: `${tokenClass} ${count}`,
        exact: true,
      }),
      `"${tokenClass}" section shows ${count} tokens`,
    ).toBeVisible();
  }

  /**
   * Checks the token pills of a group, in display order.
   * @param group Group whose pills are checked.
   * @param segments Last segment of each token name in the expected order, e.g.
   * ['big', 'small'] for primary.big and primary.small.
   */
  async checkTokenOrderInGroup(group: TokenGroupData, segments: string[]) {
    await expect(
      (await this.getTokenGroupChildren(group)).locator(
        'span[class*="last-name-wrapper"]',
      ),
      `Group "${group.name}" lists ${segments.join(', ')} in that order`,
    ).toHaveText(segments);
  }

  /**
   * Clicks a token group's button, which expands or collapses it.
   * @param group Group to click.
   */
  async clickOnTokenGroup(group: TokenGroupData) {
    await this.getTokenGroupButton(group).click();
  }

  /**
   * Checks whether a token group is expanded.
   * @param group Group to check.
   * @param expanded Whether it should be expanded (default true).
   */
  async isTokenGroupExpanded(group: TokenGroupData, expanded = true) {
    await expect(this.getTokenGroupButton(group)).toHaveAttribute(
      'aria-expanded',
      expanded ? 'true' : 'false',
    );
  }

  async renameTokenAndConfirmRemap(
    originalToken: MainToken<TokenClass>,
    newName: string,
  ): Promise<void> {
    await this.expandTokenByName(originalToken.class);
    await this.clickEditToken(originalToken);
    await this.tokenNameInput.fill(newName);
    await this.baseComp.modalSaveButton.click();
    await this.isRemapTokenModalVisible();
    await this.clickRemapTokensButton();
    await this.tokensPage.waitForChangeIsSaved();
    await this.isTokenVisibleWithName(newName);
  }

  /**
   * Renames a token through the edit modal and chooses "Don't remap" in the
   * remap modal, so shapes keep pointing to the old (now broken) name.
   *
   * @param originalToken - Token to rename; its class is used to expand its
   *   section and its name to open the edit modal.
   * @param newName - New name to save for the token.
   */
  async renameTokenAndSkipRemap(
    originalToken: MainToken<TokenClass>,
    newName: string,
  ): Promise<void> {
    await this.expandTokenByName(originalToken.class);
    await this.clickEditToken(originalToken);
    await this.tokenNameInput.fill(newName);
    await this.baseComp.modalSaveButton.click();
    await this.isRemapTokenModalVisible();
    await this.dontRemapButton.click();
    await this.tokensPage.waitForChangeIsSaved();
    await this.isTokenVisibleWithName(newName);
  }

  async clearTokenNameInput() {
    await this.tokenNameInput.clear();
  }

  async isErrorHintMessageVisible(message: string) {
    await expect(
      this.errorHintMessage.getByText(message),
      `Error hint message "${message}" is visible`,
    ).toBeVisible();
  }

  async isErrorHintMessageNotVisible() {
    await expect(
      this.errorHintMessage,
      `Error hint message is NOT visible`,
    ).not.toBeVisible();
  }

  async hasTokenNameInputSpecificText(tokenName: string) {
    await expect(
      this.tokenNameInput,
      `Name input contains text "${tokenName}"`,
    ).toHaveValue(tokenName);
  }
}
