import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

/** A point of the canvas, relative to its top-left corner. */
export type CanvasPoint = { x: number; y: number };

/**
 * The canvas; coordinates are relative to its top-left corner, in screen pixels (at the
 * default 100% zoom they match the design coordinates). Most canvas actions still live
 * in MainPage and move here progressively.
 */
export class ViewportComponent extends BaseComponent {
  constructor(page: Page, root: Locator) {
    super(page, root);
  }

  /**
   * Returns the title drawn above a board or main component on the canvas. Titles
   * are SVG groups with no role or test id:
   * `<g class="frame-title"><svg><use href="#icon-…"/></svg>…<div>Name</div></g>`.
   * @param name Name exactly as shown in the title.
   * @returns The title's SVG group.
   */
  private getFrameTitle(name: string): Locator {
    return this.root
      .locator('g.frame-title')
      .filter({ has: this.page.getByText(name, { exact: true }) });
  }

  /**
   * Checks whether the thumbnail icon is shown before a board's title on the canvas.
   * @param name Board name exactly as shown in its title.
   * @param visible Whether the icon should be shown (default true).
   */
  async checkBoardThumbnailIconIsVisible(name: string, visible = true) {
    const icon = this.getFrameTitle(name).locator(
      'use[href="#icon-boards-thumbnail"]',
    );
    visible
      ? await expect(icon, `Board "${name}" shows the thumbnail icon`).toBeVisible()
      : await expect(icon, `Board "${name}" has no thumbnail icon`).toHaveCount(0);
  }

  /**
   * Checks a main component's title is shown on the canvas, with the component icon.
   * @param name Component name exactly as in its title.
   */
  async checkMainComponentTitleIsVisible(name: string) {
    await expect(
      this.getFrameTitle(name).locator('use[href="#icon-component"]'),
      `Canvas shows the main component title "${name}"`,
    ).toBeVisible();
  }

  /**
   * Checks the size badge under the selection. The badge is an SVG group with no
   * role or test id, so it is found by its class `selection-size-badge`.
   * @param size Size as shown, e.g. '100 x 100'.
   */
  async checkSelectionSizeBadgeHasText(size: string) {
    await expect(
      this.root.locator('g.selection-size-badge'),
      `Selection size badge shows ${size}`,
    ).toHaveText(size);
  }

  /**
   * Converts a point of the canvas to page coordinates.
   * @param x Horizontal offset from the canvas' left edge.
   * @param y Vertical offset from the canvas' top edge.
   * @returns The point in page coordinates.
   */
  private async toPagePoint(x: number, y: number) {
    const box = await this.root.boundingBox();
    if (!box) throw new Error('Viewport is not visible');
    return { x: box.x + x, y: box.y + y };
  }

  /**
   * Opens the shape context menu with a right-click on a point of the canvas.
   * @param x Horizontal offset from the canvas' left edge.
   * @param y Vertical offset from the canvas' top edge.
   */
  async openContextMenuAt(x: number, y: number) {
    const point = await this.hover({ x, y });
    await this.page.mouse.click(point.x, point.y, { button: 'right' });
  }

  /**
   * Drags the shape under a point of the canvas to another point.
   * @param from Point on the shape, relative to the canvas.
   * @param to Point to drop it at, relative to the canvas.
   */
  async dragShape(from: CanvasPoint, to: CanvasPoint) {
    await this.hover(from);
    await this.page.mouse.down();
    const end = await this.toPagePoint(to.x, to.y);
    await this.page.mouse.move(end.x, end.y, { steps: 10 });
    await this.page.mouse.up();
  }

  /**
   * Resizes the selected shape by dragging one of its sides.
   * @param side Side of the selection to drag.
   * @param distance Distance in screen px; positive goes outwards (the shape grows).
   */
  async dragSelectionSide(
    side: 'top' | 'right' | 'bottom' | 'left',
    distance: number,
  ) {
    const box = await this.root
      .getByTestId(`resize-side-handler-${side}`)
      .boundingBox();
    if (!box) throw new Error(`The ${side} side of the selection is not visible`);
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const direction = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] }[
      side
    ];
    await this.page.mouse.move(start.x, start.y);
    await this.page.mouse.down();
    await this.page.mouse.move(
      start.x + direction[0] * distance,
      start.y + direction[1] * distance,
      { steps: 10 },
    );
    await this.page.mouse.up();
  }

  /**
   * Zooms the canvas with Ctrl + mouse wheel, with the pointer on the canvas' center.
   * @param direction 'in' scrolls the wheel up, 'out' scrolls it down.
   * @param steps Number of wheel scrolls.
   */
  async zoomWithCtrlWheel(direction: 'in' | 'out', steps = 3) {
    const box = await this.root.boundingBox();
    if (!box) throw new Error('Viewport is not visible');
    await this.hover({ x: box.width / 2, y: box.height / 2 });
    await this.page.keyboard.down('Control');
    for (let i = 0; i < steps; i++) {
      await this.page.mouse.wheel(0, direction === 'in' ? -100 : 100);
    }
    await this.page.keyboard.up('Control');
  }

  /**
   * Moves the pointer across the canvas between two points, e.g. so other users see it.
   * @param from Start point, relative to the canvas.
   * @param to End point, relative to the canvas.
   */
  async movePointer(from: CanvasPoint, to: CanvasPoint) {
    await this.hover(from);
    const end = await this.toPagePoint(to.x, to.y);
    await this.page.mouse.move(end.x, end.y, { steps: 10 });
  }

  /**
   * Checks that another user's pointer, labeled with their name, is shown on the canvas.
   * @param name User name, e.g. 'QA Editor'.
   */
  async checkUserPointerIsVisible(name: string) {
    await expect(
      // Drawn in the viewport's SVG controls, not by the WebGL renderer
      this.root.locator('[class*="multiuser-cursor"]').filter({ hasText: name }),
      `${name}'s pointer is shown on the canvas`,
    ).toBeVisible();
  }

  /**
   * Checks whether a shape name is being edited on the canvas (the inline input over its title).
   * @param editing Expected state; default true.
   */
  async checkShapeNameInputVisible(editing = true) {
    await expect(
      this.root.getByRole('textbox'),
      editing
        ? 'A shape name is being edited on the canvas'
        : 'No shape name is being edited on the canvas',
    ).toHaveCount(editing ? 1 : 0);
  }

  /**
   * Moves the mouse onto a point of the canvas, so the shape under it gets hovered.
   * @param point Point relative to the canvas.
   * @returns The point in page coordinates.
   */
  async hover({ x, y }: CanvasPoint) {
    const point = await this.toPagePoint(x, y);
    // The renderer finds the shape under the pointer on mouse move, not on click
    await this.page.mouse.move(point.x - 5, point.y - 5);
    await this.page.mouse.move(point.x, point.y, { steps: 5 });
    return point;
  }

  /**
   * Drops an image file on the canvas, as when it's dragged from the system's file
   * browser. Penpot imports it centered on the drop point.
   * @param filePath Path of the image, relative to the repo root (e.g. `images/sample.jpeg`).
   * @param point Drop point, relative to the canvas.
   */
  async dropImageFile(filePath: string, point: CanvasPoint) {
    const mimeTypes: Record<string, string> = {
      '.gif': 'image/gif',
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
    };
    const file = {
      name: path.basename(filePath),
      type: mimeTypes[path.extname(filePath).toLowerCase()],
      base64: fs.readFileSync(filePath).toString('base64'),
    };
    const dataTransfer = await this.page.evaluateHandle(({ name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type }));
      return transfer;
    }, file);
    const { x, y } = await this.toPagePoint(point.x, point.y);
    const position = { clientX: x, clientY: y };
    // The drop handlers are on the canvas controls svg, which has no role or test id
    const dropTarget = this.root.locator('#viewport-controls');
    await dropTarget.dispatchEvent('dragenter', { dataTransfer, ...position });
    await dropTarget.dispatchEvent('dragover', { dataTransfer, ...position });
    await dropTarget.dispatchEvent('drop', { dataTransfer, ...position });
  }

  /**
   * Presses the mouse button on a point of the canvas and keeps it held, e.g. to
   * pick a color with the eyedropper. Release it with releaseMouse().
   * @param point Point relative to the canvas.
   */
  async pressMouseAt(point: CanvasPoint) {
    await this.hover(point);
    await this.page.mouse.down();
  }

  /** Releases the mouse button held by pressMouseAt(). */
  async releaseMouse() {
    await this.page.mouse.up();
  }
}
