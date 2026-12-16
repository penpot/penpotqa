import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/** Viewer sections, by the name of their header button. */
export const ViewerSection = {
  Interactions: 'Interactions (G V)',
  Comments: 'Comments (G C)',
  Inspect: 'Inspect (G I)',
} as const;

export type ViewerSectionName = keyof typeof ViewerSection;

/** Options of the Interactions dropdown. */
export const InteractionsMode = {
  Hide: "Don't show interactions",
  Show: 'Show interactions',
  ShowOnClick: 'Show interactions on click',
} as const;

export type InteractionsModeName =
  (typeof InteractionsMode)[keyof typeof InteractionsMode];

/** Options of the Comments dropdown (Comments section only). */
export const CommentsOption = {
  ShowAll: 'Show all comments',
  ShowYours: 'Show only your comments',
  ShowMentions: 'Show only your mentions',
  HideResolved: 'Hide resolved comments',
  ShowList: 'Show comments list',
} as const;

export type CommentsOptionName =
  (typeof CommentsOption)[keyof typeof CommentsOption];

/** Scale options of the zoom dropdown, below the zoom buttons. */
export const ScaleOption = {
  Fit: 'Fit - Scale down to fit',
  Fill: 'Fill - Scale to fill',
  FullScreen: 'Full screen',
} as const;

export type ScaleOptionName = (typeof ScaleOption)[keyof typeof ScaleOption];

/**
 * Header of the viewer: the page and board breadcrumbs, the section buttons, the
 * Interactions, Comments and zoom dropdowns, and the Edit, Full Screen and Share
 * buttons. Each dropdown is an unlabelled list next to its button, so the lists are
 * rooted on their class.
 */
export class ViewerHeaderComponent extends BaseComponent {
  readonly pageDropdownButton: Locator;
  readonly pageDropdown: Locator;
  readonly boardDropdownButton: Locator;
  readonly interactionsDropdownButton: Locator;
  readonly interactionsDropdown: Locator;
  readonly commentsDropdownButton: Locator;
  readonly commentsDropdown: Locator;
  readonly scaleDropdownButton: Locator;
  readonly scaleDropdown: Locator;
  readonly zoomOutButton: Locator;
  readonly zoomInButton: Locator;
  readonly resetZoomButton: Locator;
  readonly editButton: Locator;
  readonly fullScreenButton: Locator;
  readonly shareButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.pageDropdownButton = root
      .getByTitle('Sitemap')
      .locator('button[aria-haspopup="menu"]');
    this.pageDropdown = root.locator('ul[class*="dropdown-sitemap"]');
    this.boardDropdownButton = root.locator('#current-frame');
    this.interactionsDropdownButton = root.getByRole('button', {
      name: 'Interactions',
      exact: true,
    });
    this.interactionsDropdown = root.locator(
      'ul[class*="viewer_interactions__dropdown"]',
    );
    this.commentsDropdownButton = root.getByTestId('viewer-comments-dropdown');
    this.commentsDropdown = root.locator('ul[class*="viewer_comments__dropdown"]');
    this.scaleDropdownButton = root.getByTitle('Zoom', { exact: true });
    this.scaleDropdown = root.locator('ul[class*="viewer_header__dropdown"]');
    this.zoomOutButton = this.scaleDropdown.getByRole('button', {
      name: 'Zoom out',
    });
    this.zoomInButton = this.scaleDropdown.getByRole('button', { name: 'Zoom in' });
    this.resetZoomButton = this.scaleDropdown.getByRole('button', { name: 'Reset' });
    this.editButton = root.getByRole('button', { name: 'Edit', exact: true });
    this.fullScreenButton = root.getByRole('button', { name: 'Full Screen' });
    this.shareButton = root.getByRole('button', { name: 'Share', exact: true });
  }

  /**
   * Returns the button that opens a viewer section.
   * @param section Section name, e.g. 'Comments'.
   * @returns The section's header button.
   */
  sectionButton(section: ViewerSectionName): Locator {
    return this.root.getByRole('button', { name: ViewerSection[section] });
  }

  /**
   * Returns the option of a header dropdown whose label is `label`.
   * @param dropdown The dropdown list.
   * @param label Option label.
   * @returns The option's list item.
   */
  private option(dropdown: Locator, label: string): Locator {
    return dropdown
      .getByRole('listitem')
      .filter({ has: this.page.getByText(label, { exact: true }) });
  }

  /**
   * Opens a dropdown with its button, unless it's open already.
   * @param button The button that toggles the dropdown.
   * @param dropdown The dropdown list.
   * @param name Dropdown name for the report.
   */
  private async openDropdown(button: Locator, dropdown: Locator, name: string) {
    if ((await button.getAttribute('aria-expanded')) !== 'true') {
      await button.click();
    }
    await expect(dropdown, `${name} dropdown is open`).toBeVisible();
  }

  /**
   * Opens a viewer section with its header button, then moves the pointer off the
   * header so the button's tooltip doesn't stay open.
   * @param section Section name, e.g. 'Inspect'.
   */
  async openSection(section: ViewerSectionName) {
    await this.sectionButton(section).click();
    await expect(
      this.sectionButton(section),
      `${section} section is selected`,
    ).toHaveAttribute('aria-pressed', 'true');
    await this.page.mouse.move(500, 700);
  }

  /** Opens the page dropdown of the breadcrumb, if it's closed. */
  async openPageDropdown() {
    await this.openDropdown(this.pageDropdownButton, this.pageDropdown, 'Page');
  }

  /**
   * Opens the page dropdown and goes to a page.
   * @param name Page name, e.g. 'Page 2'.
   */
  async selectPage(name: string) {
    await this.openPageDropdown();
    await this.option(this.pageDropdown, name).click();
  }

  /** Opens the board dropdown, which shows the board thumbnails. */
  async openBoardDropdown() {
    await this.boardDropdownButton.click();
  }

  /** Opens the Interactions dropdown, if it's closed. */
  async openInteractionsDropdown() {
    await this.openDropdown(
      this.interactionsDropdownButton,
      this.interactionsDropdown,
      'Interactions',
    );
  }

  /** Closes the Interactions dropdown with its button, if it's open. */
  async closeInteractionsDropdown() {
    if (
      (await this.interactionsDropdownButton.getAttribute('aria-expanded')) ===
      'true'
    ) {
      await this.interactionsDropdownButton.click();
    }
    await expect(
      this.interactionsDropdown,
      'Interactions dropdown is closed',
    ).toBeHidden();
  }

  /**
   * Opens the Interactions dropdown and picks how interactions are shown.
   * @param mode Option label, e.g. 'Show interactions'.
   */
  async selectInteractionsMode(mode: InteractionsModeName) {
    await this.openInteractionsDropdown();
    await this.option(this.interactionsDropdown, mode).click();
  }

  /** Opens the Comments dropdown of the Comments section, if it's closed. */
  async openCommentsDropdown() {
    await this.openDropdown(
      this.commentsDropdownButton,
      this.commentsDropdown,
      'Comments',
    );
  }

  /**
   * Opens the Comments dropdown and clicks an option. "Hide resolved comments" and
   * "Show comments list" toggle each time they're clicked.
   * @param option Option label, e.g. 'Show comments list'.
   */
  async selectCommentsOption(option: CommentsOptionName) {
    await this.openCommentsDropdown();
    await this.option(this.commentsDropdown, option).click();
  }

  /** Opens the zoom dropdown, if it's closed. */
  async openScaleDropdown() {
    await this.openDropdown(this.scaleDropdownButton, this.scaleDropdown, 'Zoom');
  }

  /**
   * Opens the zoom dropdown and picks a scale option.
   * @param option Option label, e.g. 'Fit - Scale down to fit'.
   */
  async selectScaleOption(option: ScaleOptionName) {
    await this.openScaleDropdown();
    await this.scaleDropdown
      .locator('li[class*="zoom-option"]')
      .filter({ hasText: new RegExp(`^${option}`) })
      .click();
  }

  /** Zooms in one step with the zoom dropdown's button. */
  async zoomIn() {
    await this.openScaleDropdown();
    await this.zoomInButton.click();
  }

  /** Zooms out one step with the zoom dropdown's button. */
  async zoomOut() {
    await this.openScaleDropdown();
    await this.zoomOutButton.click();
  }

  /** Resets the zoom to 100% with the zoom dropdown's Reset button, which closes it. */
  async resetZoom() {
    await this.openScaleDropdown();
    await this.resetZoomButton.click();
  }

  /** Opens the Share dialog. */
  async openShareDialog() {
    await this.shareButton.click();
  }

  /**
   * Clicks Edit, which opens the file in the workspace: in a new tab when the
   * workspace isn't open yet, in the existing one otherwise.
   */
  async clickEdit() {
    await this.editButton.click();
  }

  /**
   * Checks that the header is on screen, as in full screen mode once the pointer
   * hovers the top edge.
   */
  async checkHeaderIsInViewport() {
    await expect(
      this.scaleDropdownButton,
      'Viewer header is shown',
    ).toBeInViewport();
  }

  /**
   * Checks the file and page names of the breadcrumb.
   * @param fileName File name, e.g. 'New File 1'.
   * @param pageName Page name, e.g. 'Page 1'.
   */
  async checkCurrentPageIs(fileName: string, pageName: string) {
    await expect(
      this.pageDropdownButton,
      `Viewer shows page "${pageName}" of "${fileName}"`,
    ).toHaveText(`${fileName} / ${pageName}`);
  }

  /**
   * Checks the name of the board shown, in the breadcrumb.
   * @param name Board name, e.g. 'Board'.
   */
  async checkCurrentBoardNameIs(name: string) {
    await expect(
      this.boardDropdownButton,
      `Viewer shows board "${name}"`,
    ).toHaveText(name);
  }

  /** Checks that the board breadcrumb is empty, as on a page without boards. */
  async checkBoardNameIsEmpty() {
    await expect(this.boardDropdownButton, 'No board name in the header').toHaveText(
      '',
    );
  }

  /**
   * Checks which viewer section is selected: its header button is pressed and the
   * others aren't, or aren't shown, as on a share link without that permission.
   * @param section Section name, e.g. 'Interactions'.
   */
  async checkSectionIsSelected(section: ViewerSectionName) {
    await expect(
      this.sectionButton(section),
      `${section} section is selected`,
    ).toHaveAttribute('aria-pressed', 'true');
    for (const name of Object.keys(ViewerSection) as ViewerSectionName[]) {
      if (name !== section) {
        await expect(
          this.sectionButton(name).and(this.page.locator('[aria-pressed="true"]')),
          `${name} section is not selected`,
        ).toHaveCount(0);
      }
    }
  }

  /**
   * Checks which viewer sections a user can open: shared links show only the
   * sections their permissions allow.
   * @param sections Sections whose button should be shown; the others should be
   *   hidden.
   */
  async checkAvailableSectionsAre(sections: ViewerSectionName[]) {
    for (const name of Object.keys(ViewerSection) as ViewerSectionName[]) {
      const available = sections.includes(name);
      await expect(
        this.sectionButton(name),
        `${name} section is ${available ? '' : 'not '}available`,
      ).toBeVisible({ visible: available });
    }
  }

  /**
   * Checks whether the Edit and Share buttons are shown: only team members get
   * them, not visitors of a share link.
   * @param visible Whether they should be shown.
   */
  async checkEditAndShareAreVisible(visible: boolean) {
    for (const [name, button] of [
      ['Edit', this.editButton],
      ['Share', this.shareButton],
    ] as const) {
      await expect(
        button,
        `${name} button is ${visible ? 'shown' : 'hidden'}`,
      ).toBeVisible({ visible });
    }
  }

  /**
   * Checks the zoom level shown on the zoom dropdown button.
   * @param percent Expected zoom percentage, e.g. 100.
   */
  async checkScalePercent(percent: number) {
    await expect(this.scaleDropdownButton, `Zoom is ${percent}%`).toHaveText(
      `${percent}%`,
    );
  }

  /**
   * Checks that the zoom level shown is above or below a value.
   * @param comparison 'above' or 'below'.
   * @param percent Zoom percentage to compare with, e.g. 100.
   */
  async checkScaleIs(comparison: 'above' | 'below', percent: number) {
    const poll = expect.poll(
      async () => parseFloat(await this.scaleDropdownButton.innerText()),
      { message: `Zoom is ${comparison} ${percent}%` },
    );
    await (comparison === 'above'
      ? poll.toBeGreaterThan(percent)
      : poll.toBeLessThan(percent));
  }

  /**
   * Checks the options of an open dropdown, in order, and which one is selected.
   * @param dropdown The dropdown list.
   * @param name Dropdown name for the report.
   * @param options Option labels, in order.
   * @param selected Label of the selected option, if the dropdown marks one.
   */
  private async checkDropdown(
    dropdown: Locator,
    name: string,
    options: string[],
    selected?: string,
  ) {
    await expect(
      dropdown.getByRole('listitem'),
      `${name} dropdown lists ${options.join(', ')}`,
    ).toHaveText(options);
    if (selected) {
      await expect(
        dropdown.locator('li[class*="selected"]'),
        `"${selected}" is selected in the ${name} dropdown`,
      ).toHaveText(selected);
    }
  }

  /**
   * Checks the options of the open Interactions dropdown and the selected one.
   * @param selected Label of the selected option.
   */
  async checkInteractionsDropdownOptionsAre(selected: InteractionsModeName) {
    await this.checkDropdown(
      this.interactionsDropdown,
      'Interactions',
      Object.values(InteractionsMode),
      selected,
    );
  }

  /**
   * Checks the open zoom dropdown: the zoom level between its buttons and the scale
   * options.
   * @param percent Zoom percentage shown in the dropdown, e.g. 100.
   */
  async checkScaleDropdownOptionsAre(percent: number) {
    await expect(
      this.scaleDropdown.getByRole('paragraph'),
      `Zoom dropdown shows ${percent}%`,
    ).toHaveText(`${percent}%`);
    for (const button of [
      this.zoomOutButton,
      this.zoomInButton,
      this.resetZoomButton,
    ]) {
      await expect(button, 'Zoom dropdown has its zoom buttons').toBeVisible();
    }
    await expect(
      this.scaleDropdown.locator('li[class*="zoom-option"]'),
      'Zoom dropdown lists Fit, Fill and Full screen',
    ).toHaveText(
      Object.values(ScaleOption).map((option) => new RegExp(`^${option}`)),
    );
  }

  /**
   * Checks the pages of the open page dropdown, in order, and the selected one.
   * @param pages Page names, in order.
   * @param selected Name of the current page.
   */
  async checkPageDropdownOptionsAre(pages: string[], selected: string) {
    await this.checkDropdown(this.pageDropdown, 'Page', pages, selected);
  }

  /**
   * Checks whether the page dropdown is open.
   * @param open Whether it should be open. Defaults to true.
   */
  async checkPageDropdownIsOpen(open = true) {
    await expect(
      this.pageDropdown,
      `Page dropdown is ${open ? 'open' : 'closed'}`,
    ).toBeVisible({ visible: open });
  }
}
