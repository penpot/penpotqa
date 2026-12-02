import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/** Layout directions as the direction buttons' titles show them (grid layouts only have Row and Column). */
export const LayoutDirection = {
  Row: 'Row',
  RowReverse: 'Row reverse',
  Column: 'Column',
  ColumnReverse: 'Column reverse',
} as const;

export type LayoutDirectionName =
  (typeof LayoutDirection)[keyof typeof LayoutDirection];

/** Align content options of a wrapped flex layout, as their titles show them. */
export const AlignContent = {
  Start: 'Align content start',
  Center: 'Align content center',
  End: 'Align content end',
  SpaceBetween: 'Align content space-between',
  SpaceAround: 'Align content space-around',
  SpaceEvenly: 'Align content space-evenly',
} as const;

export type AlignContentName = (typeof AlignContent)[keyof typeof AlignContent];

/**
 * Padding fields of the layout, by their accessible names: Vertical and Horizontal
 * while all sides are paired, the four sides once they differ.
 */
export const LayoutPadding = {
  Vertical: 'Vertical padding',
  Horizontal: 'Horizontal padding',
  Top: 'Top padding',
  Right: 'Right padding',
  Bottom: 'Bottom padding',
  Left: 'Left padding',
} as const;

export type LayoutPaddingName = (typeof LayoutPadding)[keyof typeof LayoutPadding];

/** Layout types a board can have. */
export const LayoutType = {
  Flex: 'flex',
  Grid: 'grid',
} as const;

export type LayoutTypeName = (typeof LayoutType)[keyof typeof LayoutType];

/**
 * The Layout section of the Design tab for a board with a flex or grid layout.
 *
 * Most of its locators and methods still live in DesignPanelPage and move here
 * progressively.
 */
export class LayoutContainerSectionComponent extends BaseComponent {
  readonly toggleButton: Locator;
  readonly addLayoutButton: Locator;
  readonly flexLayoutOption: Locator;
  readonly gridLayoutOption: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.toggleButton = root.getByRole('button', { name: 'Layout', exact: true });
    this.addLayoutButton = root.getByRole('button', { name: 'Add layout' });
    this.flexLayoutOption = root.getByRole('button', { name: 'Flex layout' });
    this.gridLayoutOption = root.getByRole('button', { name: 'Grid layout' });
  }

  /** Clicks the "+" (Add layout) button of the Layout section, which opens the layout options. */
  async clickAddLayoutButton() {
    await this.addLayoutButton.click();
  }

  /** Checks that the "Flex layout" and "Grid layout" options are shown. */
  async checkAddLayoutOptionsAreVisible() {
    await expect(
      this.flexLayoutOption,
      '"Flex layout" option is visible',
    ).toBeVisible();
    await expect(
      this.gridLayoutOption,
      '"Grid layout" option is visible',
    ).toBeVisible();
  }

  /**
   * Adds a layout by choosing one of the options the "+" button opened.
   * @param type Layout to add, see LayoutType.
   */
  async selectAddLayoutOption(type: LayoutTypeName) {
    await (
      type === LayoutType.Flex ? this.flexLayoutOption : this.gridLayoutOption
    ).click();
  }

  /** Expands the section if it is collapsed (adding a layout from the canvas leaves it collapsed). */
  async expand() {
    await expect(this.toggleButton, 'Layout section is shown').toBeVisible();
    if (!(await this.getDirectionButton(LayoutDirection.Row).isVisible())) {
      await this.toggleButton.click();
    }
    await expect(
      this.getDirectionButton(LayoutDirection.Row),
      'Layout section is expanded',
    ).toBeVisible();
  }

  /**
   * Returns a direction button, found by its title.
   * @param direction Direction, see LayoutDirection.
   */
  getDirectionButton(direction: LayoutDirectionName): Locator {
    return this.root.getByTitle(direction, { exact: true });
  }

  /**
   * Changes the layout direction.
   * @param direction Direction, see LayoutDirection.
   */
  async changeDirection(direction: LayoutDirectionName) {
    await this.expand();
    await this.getDirectionButton(direction).click();
  }

  /**
   * Checks which direction button is selected.
   * @param direction Expected direction, see LayoutDirection.
   */
  async checkDirection(direction: LayoutDirectionName) {
    await expect(
      this.getDirectionButton(direction),
      `Layout direction "${direction}" is selected`,
    ).toBeChecked();
  }

  /**
   * Checks whether the board's layout is flex or grid, by the direction radio group the
   * Layout section shows (its labels' test ids are flex-direction-row / grid-direction-row).
   * @param type Expected layout type, see LayoutType.
   */
  async checkLayoutType(type: LayoutTypeName) {
    const other = type === LayoutType.Flex ? LayoutType.Grid : LayoutType.Flex;
    await expect(
      this.root.getByTestId(`${type}-direction-row`),
      `Layout type is ${type}`,
    ).toBeVisible();
    await expect(
      this.root.getByTestId(`${other}-direction-row`),
      `Layout type is not ${other}`,
    ).toHaveCount(0);
  }

  /**
   * Checks the values of several padding fields; expands the section first.
   * @param paddings Expected value by field, e.g. { [LayoutPadding.Top]: '70' }.
   */
  async checkPaddingsHaveValues(
    paddings: Partial<Record<LayoutPaddingName, string>>,
  ) {
    await this.expand();
    for (const [padding, value] of Object.entries(paddings)) {
      await expect(
        this.root.getByRole('textbox', { name: padding, exact: true }),
        `${padding} is ${value}`,
      ).toHaveValue(value);
    }
  }

  /**
   * Changes how the lines of a wrapped flex layout are aligned (shown only when Wrap is on).
   * @param alignment Alignment, see AlignContent.
   */
  async changeAlignContent(alignment: AlignContentName) {
    await this.expand();
    await this.root.getByTitle(alignment, { exact: true }).click();
  }

  /**
   * Checks which align content option is selected.
   * @param alignment Expected alignment, see AlignContent.
   */
  async checkAlignContent(alignment: AlignContentName) {
    await expect(
      this.root.getByTitle(alignment, { exact: true }),
      `"${alignment}" is selected`,
    ).toBeChecked();
  }
}
