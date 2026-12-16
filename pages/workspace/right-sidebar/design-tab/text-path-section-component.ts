import { BaseComponent } from '@pages/base-component';
import { expect, type Locator, type Page } from '@playwright/test';

/** "Text on path" section of the Design tab, shown for a selected text (WebGL renderer only). */
export class TextPathSectionComponent extends BaseComponent {
  readonly addButton: Locator;
  readonly putOnPathButton: Locator;
  readonly distortButton: Locator;
  readonly showPathButton: Locator;
  readonly editPathButton: Locator;
  readonly detachButton: Locator;
  readonly flipSideButton: Locator;
  readonly startOffsetInput: Locator;
  /** Dashed curve drawn on the canvas while "Show path" is on. */
  readonly pathGuide: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.addButton = root.getByRole('button', { name: 'Text on path', exact: true });
    this.putOnPathButton = root.getByRole('button', { name: 'Put on path' });
    this.distortButton = root.getByRole('button', { name: 'Distort' });
    this.showPathButton = root.getByRole('button', { name: 'Show path' });
    this.editPathButton = root.getByRole('button', { name: 'Edit path' });
    this.detachButton = root.getByRole('button', { name: 'Detach from path' });
    this.flipSideButton = root.getByRole('button', { name: 'Flip side' });
    this.startOffsetInput = root.getByRole('textbox', { name: 'Start offset' });
    // Drawn over the canvas, outside the sidebar, with no role or label
    this.pathGuide = page.getByTestId('viewport').locator('g.text-path-guides path');
  }

  /** Lays the selected text on a new arc, from the plus menu. The path editor opens on it. */
  async putOnPath() {
    await this.addButton.click();
    await this.putOnPathButton.click();
  }

  /** Stretches the selected text between two edges, from the plus menu. The path editor opens on them. */
  async distort() {
    await this.addButton.click();
    await this.distortButton.click();
  }

  /** Opens the path of the selected text in the path editor. */
  async editPath() {
    await this.editPathButton.click();
  }

  /** Lays the selected text flat again; its path becomes a layer. */
  async detach() {
    await this.detachButton.click();
  }

  /** Toggles the path guide on the canvas. */
  async toggleShowPath() {
    await this.showPathButton.click();
  }

  /** Toggles the side of the path the text sits on. */
  async toggleFlipSide() {
    await this.flipSideButton.click();
  }

  /**
   * Sets where the text starts along the path.
   * @param percent Share of the path's length, 0 to 100, e.g. '25'.
   */
  async setStartOffset(percent: string) {
    await this.startOffsetInput.fill(percent);
    await this.startOffsetInput.press('Enter');
  }

  /**
   * Checks whether the selected text is on a path: the path actions replace the plus menu.
   * @param attached Expected state; default true.
   */
  async checkTextIsOnPath(attached = true) {
    await expect(this.root, 'Text on path section is visible').toBeVisible();
    await expect(
      this.detachButton,
      `Text is ${attached ? '' : 'not '}on a path`,
    ).toBeVisible({ visible: attached });
  }

  /**
   * Checks whether the options of a text that follows a path (flip side and start
   * offset) are shown. A text that fills a shape or is distorted has none.
   * @param visible Expected state; default true.
   */
  async checkFollowOptionsAreVisible(visible = true) {
    const state = visible ? 'shown' : 'hidden';
    await expect(this.flipSideButton, `Flip side is ${state}`).toBeVisible({
      visible,
    });
    await expect(this.startOffsetInput, `Start offset is ${state}`).toBeVisible({
      visible,
    });
  }

  /**
   * Checks whether the text is flipped to the other side of the path.
   * @param flipped Expected state; default true.
   */
  async checkFlipSideIsPressed(flipped = true) {
    await expect(
      this.flipSideButton,
      `Flip side is ${flipped ? 'on' : 'off'}`,
    ).toHaveAttribute('aria-pressed', String(flipped));
  }

  /**
   * Checks the start offset of the text.
   * @param percent Expected value, e.g. '25'.
   */
  async checkStartOffsetHasValue(percent: string) {
    await expect(this.startOffsetInput, `Start offset is ${percent}`).toHaveValue(
      percent,
    );
  }

  /**
   * Checks whether the path guide is drawn on the canvas.
   * @param visible Expected state; default true.
   */
  async checkPathGuideIsVisible(visible = true) {
    await expect(
      this.pathGuide,
      `Path guide is ${visible ? '' : 'not '}drawn on the canvas`,
    ).toHaveCount(visible ? 1 : 0);
  }
}
