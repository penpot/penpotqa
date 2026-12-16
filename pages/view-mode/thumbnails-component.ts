import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/**
 * Strip of board thumbnails the board dropdown of the header opens. It has no role
 * or label, so it's rooted on its class.
 */
export class ThumbnailsComponent extends BaseComponent {
  readonly boardCount: Locator;
  readonly thumbnails: Locator;
  readonly closeButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.boardCount = root.locator('span[class*="thumbnails__counter"]');
    this.thumbnails = root.locator('button[class*="thumbnail-item"]');
    this.closeButton = root.getByRole('button', { name: 'Close' });
  }

  /**
   * Goes to a board by clicking its name under the thumbnail.
   * @param index Position of the board in the strip, from 0.
   */
  async selectBoard(index: number) {
    await this.thumbnails.nth(index).locator('[class*="thumbnail-info"]').click();
  }

  /**
   * Checks whether the strip is open.
   * @param open Whether it should be open. Defaults to true.
   */
  async checkThumbnailsAreOpen(open = true) {
    await expect(
      this.thumbnails.first(),
      `Board thumbnails are ${open ? 'shown' : 'hidden'}`,
    ).toBeVisible({ visible: open });
  }

  /**
   * Checks the boards of the strip: the count in its title and the name of each
   * thumbnail, in order.
   * @param names Board names, in order, e.g. ['Board', 'Board'].
   */
  async checkBoardNamesAre(names: string[]) {
    const count = `${names.length} ${names.length === 1 ? 'board' : 'boards'}`;
    await expect(this.boardCount, `Thumbnails title reads "${count}"`).toHaveText(
      count,
    );
    await expect(this.thumbnails, `Thumbnails show ${names.join(', ')}`).toHaveText(
      names,
    );
  }

  /**
   * Checks which thumbnail is marked as the board shown.
   * @param index Position of the board in the strip, from 0.
   */
  async checkSelectedBoardIs(index: number) {
    await expect(
      this.thumbnails.nth(index).locator('[class*="thumbnail-preview"]'),
      `Thumbnail ${index + 1} is the board shown`,
    ).toHaveClass(/selected/);
  }
}
