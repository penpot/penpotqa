import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page } from '@playwright/test';

/**
 * Gradient line drawn on the canvas over the selected shape while its gradient fill
 * is open in the color picker, with one handle per stop.
 */
export class GradientOverlayComponent extends BaseComponent {
  /** `root` is the group of gradient handlers inside the viewport (`g.gradient-handlers`). */
  constructor(page: Page, root: Locator) {
    super(page, root);
  }

  /**
   * Returns the handle of a stop on the gradient line. Handles are SVG rects with no
   * role, label or test id; `data-index` is the stop's position in the stops list.
   * @param index Position of the stop, from 0.
   * @returns The handle of the stop at `index`.
   */
  getStop(index: number): Locator {
    return this.root.locator(`rect[data-index="${index}"]`);
  }

  /**
   * Clicks a stop on the gradient line, which selects it.
   * @param index Position of the stop, from 0.
   */
  async clickStop(index: number) {
    await this.getStop(index).click();
  }
}
