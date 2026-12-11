import { BaseComponent } from '@pages/base-component';
import { TokenFieldComponent } from '@pages/components/token-field-component';
import { expect, type Locator, type Page } from '@playwright/test';

/** A position in the X axis / Y axis fields (relative to the parent board, if any). */
export type LayerPosition = { x: number; y: number };

/** A size in the Width / Height fields, in px or as token names. */
export type LayerSize = { width: string; height: string };

/**
 * Measures section of the Design tab (size, position, rotation, radius).
 * Most of its locators and methods still live in DesignPanelPage and move here progressively.
 */
export class MeasuresSectionComponent extends BaseComponent {
  readonly xAxisInput: Locator;
  readonly yAxisInput: Locator;
  readonly xAxisField: TokenFieldComponent;
  readonly yAxisField: TokenFieldComponent;
  readonly widthField: TokenFieldComponent;
  readonly heightField: TokenFieldComponent;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.xAxisInput = root.getByRole('textbox', { name: 'X axis', exact: true });
    this.yAxisInput = root.getByRole('textbox', { name: 'Y axis', exact: true });
    this.xAxisField = new TokenFieldComponent(
      page,
      root.getByLabel('X axis', { exact: true }),
      'X axis',
    );
    this.yAxisField = new TokenFieldComponent(
      page,
      root.getByLabel('Y axis', { exact: true }),
      'Y axis',
    );
    this.widthField = new TokenFieldComponent(
      page,
      root.getByLabel('Width', { exact: true }),
      'Width',
    );
    this.heightField = new TokenFieldComponent(
      page,
      root.getByLabel('Height', { exact: true }),
      'Height',
    );
  }

  /**
   * Checks the value of the Width field (or its applied token).
   * @param value Expected width in px, or the token name.
   */
  async checkSizeWidth(value: string) {
    await this.widthField.checkValue(value);
  }

  /**
   * Checks the value of the Height field (or its applied token).
   * @param value Expected height in px, or the token name.
   */
  async checkSizeHeight(value: string) {
    await this.heightField.checkValue(value);
  }

  /**
   * Checks the values of the Width and Height fields (or their applied tokens).
   * @param size Expected width and height in px, or the token names, e.g. { width: '100', height: '50' }.
   */
  async checkSizeHasValues({ width, height }: LayerSize) {
    await this.checkSizeWidth(width);
    await this.checkSizeHeight(height);
  }

  /**
   * Checks the value of the X axis field (or its applied token).
   * @param value Expected X position in px, or the token name.
   */
  async checkXAxisHasValue(value: string) {
    await this.xAxisField.checkValue(value);
  }

  /**
   * Checks the value of the Y axis field (or its applied token).
   * @param value Expected Y position in px, or the token name.
   */
  async checkYAxisHasValue(value: string) {
    await this.yAxisField.checkValue(value);
  }

  /**
   * Checks the selected layer's X axis and Y axis values.
   * @param position Expected position, e.g. { x: 0, y: 37.5 }.
   */
  async checkPosition({ x, y }: LayerPosition) {
    await expect(this.xAxisInput, `X axis is ${x}`).toHaveValue(String(x));
    await expect(this.yAxisInput, `Y axis is ${y}`).toHaveValue(String(y));
  }
}
