import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/** Sides of a board with layout that have a padding handle on the canvas. */
export const PaddingSide = {
  Top: 'top',
  Right: 'right',
  Bottom: 'bottom',
  Left: 'left',
} as const;

export type PaddingSideName = (typeof PaddingSide)[keyof typeof PaddingSide];

/** Keys that change what a padding drag affects. */
export type PaddingDragModifier = 'Shift' | 'Alt';

/** The handles are drawn in this order, one per side. */
const SIDE_ORDER: PaddingSideName[] = ['top', 'right', 'bottom', 'left'];

/**
 * Padding handles drawn on the canvas for the selected board with flex layout:
 * one small handle per side, in the middle of the padding area. Hovering a handle
 * highlights its padding area; dragging it changes the padding.
 */
export class LayoutOverlayComponent extends BaseComponent {
  private readonly paddings: Locator;

  /** `root` is the group of padding handles inside the viewport (`g.paddings`). */
  constructor(page: Page, root: Locator) {
    super(page, root);
    this.paddings = root.locator('g.padding-rect');
  }

  private padding(side: PaddingSideName): Locator {
    return this.paddings.nth(SIDE_ORDER.indexOf(side));
  }

  private async handleCenter(side: PaddingSideName) {
    const box = await this.padding(side).locator('rect.handle').boundingBox();
    if (!box) throw new Error(`The ${side} padding handle is not visible`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  /**
   * Moves the pointer onto a padding handle.
   * @param side Side of the board, see PaddingSide.
   */
  async hoverPaddingHandle(side: PaddingSideName) {
    const { x, y } = await this.handleCenter(side);
    await this.page.mouse.move(x, y);
  }

  /**
   * Drags a padding handle towards the center of the board (positive distance) or
   * towards its edge (negative distance). With the board at 100% zoom, the padding
   * changes by the same number of px.
   * @param side Side of the board, see PaddingSide.
   * @param distance Distance in screen px; positive goes inwards.
   * @param modifier Key held during the drag: Shift changes the opposite side too,
   *   Alt changes all four sides.
   */
  async dragPaddingHandle(
    side: PaddingSideName,
    distance: number,
    modifier?: PaddingDragModifier,
  ) {
    const start = await this.handleCenter(side);
    const direction = { top: [0, 1], bottom: [0, -1], left: [1, 0], right: [-1, 0] }[
      side
    ];
    await this.page.mouse.move(start.x, start.y);
    if (modifier) await this.page.keyboard.down(modifier);
    await this.page.mouse.down();
    await this.page.mouse.move(
      start.x + direction[0] * distance,
      start.y + direction[1] * distance,
      { steps: 10 },
    );
    await this.page.mouse.up();
    if (modifier) await this.page.keyboard.up(modifier);
  }

  /**
   * Checks whether a padding area is highlighted, as it is while its handle is hovered
   * or dragged.
   * @param side Side of the board, see PaddingSide.
   * @param highlighted Expected state; default true.
   */
  async checkPaddingIsHighlighted(side: PaddingSideName, highlighted = true) {
    const area = this.padding(side).locator('rect.info-area');
    const message = `The ${side} padding is ${highlighted ? '' : 'not '}highlighted`;
    if (highlighted) {
      await expect(area, message).not.toHaveCSS('fill', 'none');
    } else {
      await expect(area, message).toHaveCSS('fill', 'none');
    }
  }
}
