import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/** Fill types offered by the color picker's type dropdown. */
export type ColorPickerFillType = 'Solid' | 'Gradient' | 'Image';

/** Red, Green, Blue (0-255) and Alpha (0-100) values, as the picker's inputs show them. */
export type RgbaColor = [red: number, green: number, blue: number, alpha: number];

/**
 * Color picker opened from a color bullet; it renders outside the sidebars.
 * Most picker actions still live in ColorPalettePage and move here progressively.
 */
export class ColorPickerComponent extends BaseComponent {
  readonly eyedropperButton: Locator;
  readonly fillTypeDropdown: Locator;
  readonly hexInput: Locator;
  readonly imageUploadInput: Locator;

  constructor(page: Page) {
    super(page, page.getByTestId('colorpicker'));
    this.eyedropperButton = this.root.getByRole('button', {
      name: 'Pick color from screen',
    });
    // The type dropdown is the picker's first combobox (the Linear/Radial one comes later)
    this.fillTypeDropdown = this.root.getByRole('combobox').first();
    this.hexInput = this.root.getByRole('textbox', {
      name: 'Hexadecimal color value',
    });
    this.imageUploadInput = this.root.getByLabel('uploader');
  }

  /**
   * Checks whether the color picker pop-up is open.
   * @param visible Expected state; default true.
   */
  async checkColorPickerIsVisible(visible = true) {
    await expect(
      this.root,
      visible ? 'Color picker is open' : 'Color picker is closed',
    ).toBeVisible({ visible });
  }

  /**
   * Checks whether the eyedropper ("Pick color from screen") is active.
   * @param active Expected state; default true.
   */
  async checkEyedropperIsActive(active = true) {
    await expect(
      this.eyedropperButton,
      `Eyedropper is ${active ? 'active' : 'inactive'}`,
    ).toHaveAttribute('aria-pressed', String(active));
  }

  /**
   * Checks the color the picker shows in its HEX and RGBA inputs.
   * @param hex Expected color with '#', lowercase, e.g. '#b1b2b5'.
   * @param rgba Expected Red, Green, Blue and Alpha values, e.g. [177, 178, 181, 100].
   */
  async checkHexAndRgbaInputsHaveValues(hex: string, rgba: RgbaColor) {
    await expect(this.hexInput, `Picker HEX is ${hex}`).toHaveValue(hex);
    for (const [index, name] of ['Red', 'Green', 'Blue', 'Alpha'].entries()) {
      await expect(
        this.root.getByRole('spinbutton', { name }),
        `Picker ${name} is ${rgba[index]}`,
      ).toHaveValue(String(rgba[index]));
    }
  }

  /**
   * Switches the fill type with the dropdown at the top of the picker.
   * @param type Fill type to select.
   */
  async selectFillType(type: ColorPickerFillType) {
    await this.fillTypeDropdown.click();
    await this.page.getByRole('option').filter({ hasText: type }).click();
  }

  /**
   * Returns a stop row of the gradient stops list (no role or test id, so found by class).
   * @param index Position of the stop in the list, from 0.
   */
  getGradientStop(index: number): Locator {
    return this.root.locator('[class*="gradient-stops-entry"]').nth(index);
  }

  /**
   * Sets the color of a gradient stop from its hex input.
   * @param index Position of the stop in the list, from 0.
   * @param hex Color without '#', e.g. 'ff0000'.
   */
  async setGradientStopColor(index: number, hex: string) {
    const input = this.getGradientStop(index).getByRole('textbox', {
      name: 'Color',
    });
    await input.fill(hex);
    await input.press('Enter');
  }

  /**
   * Sets the opacity of a gradient stop.
   * @param index Position of the stop in the list, from 0.
   * @param opacity Opacity in %, e.g. '50'.
   */
  async setGradientStopOpacity(index: number, opacity: string) {
    const input = this.getGradientStop(index).getByTestId('opacity-input');
    await input.fill(opacity);
    await input.press('Enter');
  }

  /**
   * Drags a gradient stop by its reorder handle to the position of another stop.
   * @param from Position of the stop to move, from 0.
   * @param to Position it should take, from 0.
   */
  async reorderGradientStop(from: number, to: number) {
    const source = this.getGradientStop(from);
    const target = this.getGradientStop(to);
    // The handle (shown on hover) uses native HTML5 drag events, which mouse moves don't
    // fire here, so they are dispatched by hand
    await source.hover();
    const handle = source.locator('[draggable="true"]');
    const targetHandle = target.locator('[draggable="true"]');
    const box = await targetHandle.boundingBox();
    if (!box) throw new Error(`Gradient stop ${to} is not visible`);
    // Dropping on the target handle's top edge places the stop above it, bottom edge below
    const position = {
      clientX: box.x + box.width / 2,
      clientY: from > to ? box.y + 3 : box.y + box.height - 3,
    };
    const dataTransfer = await this.page.evaluateHandle(() => new DataTransfer());
    await handle.dispatchEvent('dragstart', { dataTransfer });
    await targetHandle.dispatchEvent('dragenter', { dataTransfer, ...position });
    await targetHandle.dispatchEvent('dragover', { dataTransfer, ...position });
    await targetHandle.dispatchEvent('drop', { dataTransfer, ...position });
    await handle.dispatchEvent('dragend', { dataTransfer });
  }

  /**
   * Checks the colors of the gradient stops, in list order.
   * @param hexes Expected colors without '#', lowercase, e.g. ['304d6a', 'ff0000'].
   */
  async checkGradientStopColors(hexes: string[]) {
    for (const [index, hex] of hexes.entries()) {
      await expect(
        this.getGradientStop(index).getByRole('textbox', { name: 'Color' }),
        `Gradient stop ${index + 1} is #${hex}`,
      ).toHaveValue(hex);
    }
  }

  /**
   * Checks that a gradient stop is the selected one in the stops list (selecting it
   * on the shape's gradient line selects it here too).
   * @param index Position of the stop in the list, from 0.
   */
  async checkGradientStopIsSelected(index: number) {
    // The selected row has no aria state, only a class
    await expect(
      this.getGradientStop(index),
      `Gradient stop ${index + 1} is selected`,
    ).toHaveClass(/is-selected/);
  }

  /**
   * Checks the opacity of a gradient stop.
   * @param index Position of the stop in the list, from 0.
   * @param opacity Expected opacity in %, e.g. '50'.
   */
  async checkGradientStopOpacity(index: number, opacity: string) {
    await expect(
      this.getGradientStop(index).getByTestId('opacity-input'),
      `Gradient stop ${index + 1} opacity is ${opacity}%`,
    ).toHaveValue(opacity);
  }

  /**
   * Uploads an image for an Image fill (the picker must be in Image mode).
   * @param filePath Path of the image file, relative to the repository root.
   */
  async uploadImage(filePath: string) {
    await this.imageUploadInput.setInputFiles(filePath);
  }
}
