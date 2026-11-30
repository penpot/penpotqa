import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Fill section of the Design tab.
 * Most of its locators and methods still live in DesignPanelPage and move here progressively.
 */
export class FillSectionComponent extends BaseComponent {
  /** Hex code input of the first fill row. */
  readonly hexCodeInput: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.hexCodeInput = root.getByRole('textbox', { name: 'Color' }).first();
  }

  /**
   * Types a hex code in the first fill row and confirms it with Enter.
   * @param hex Hex code without the leading #, e.g. 'FF0000'.
   */
  async typeHexCode(hex: string) {
    await this.hexCodeInput.waitFor({ state: 'visible' });
    await this.hexCodeInput.fill(hex);
    await this.hexCodeInput.press('Enter');
    await this.checkHexCode(hex);
  }

  /**
   * Checks the hex code of the first fill row, ignoring case.
   * @param hex Hex code without the leading #, e.g. 'FF0000'.
   */
  async checkHexCode(hex: string) {
    await expect(this.hexCodeInput, `Fill hex code is ${hex}`).toHaveValue(
      new RegExp(`^${hex}$`, 'i'),
    );
  }

  /**
   * Checks that an image fill is visible (a row with the file name and "Image").
   * @param fileName Name of the uploaded image file, e.g. 'images.png'.
   */
  async checkImageFillIsVisible(fileName: string) {
    await expect(
      this.root.getByRole('button', { name: fileName, exact: true }),
      `Fill is the image "${fileName}"`,
    ).toBeVisible();
    await expect(
      this.root.getByText('Image', { exact: true }),
      'Fill type is Image',
    ).toBeVisible();
  }
}
