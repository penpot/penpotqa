import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/** Filters of the comments list's dropdown. */
export const CommentsFilter = {
  All: 'Show all comments',
  Yours: 'Show only your comments',
  Mentions: 'Show only your mentions',
} as const;

export type CommentsFilterName =
  (typeof CommentsFilter)[keyof typeof CommentsFilter];

/**
 * Comments list of the viewer, the sidebar that "Show comments list" opens in the
 * Comments section. Rooted on its content's class: the sidebar has no label.
 */
export class CommentsSidebarComponent extends BaseComponent {
  readonly title: Locator;
  readonly closeButton: Locator;
  readonly modeDropdownButton: Locator;
  readonly threads: Locator;
  readonly emptyState: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.title = root.getByText('Comments', { exact: true });
    this.closeButton = root.getByRole('button', { name: 'Close' });
    this.modeDropdownButton = root.locator('button[aria-haspopup="menu"]');
    this.threads = root.locator('div[class*="comments__item"]');
    this.emptyState = root.getByText("You're all caught up!");
  }

  /** Closes the comments list with its Close button. */
  async close() {
    await this.closeButton.click();
  }

  /**
   * Checks whether the comments list is shown.
   * @param visible Whether it should be shown. Defaults to true.
   */
  async checkCommentsListIsVisible(visible = true) {
    await expect(
      this.title,
      `Comments list is ${visible ? 'shown' : 'hidden'}`,
    ).toBeVisible({ visible });
  }

  /**
   * Checks the threads of the list: one per comment text, in order.
   * @param comments Text of each thread's first comment, in order.
   */
  async checkThreadTexts(comments: string[]) {
    await expect(
      this.threads,
      `Comments list has ${comments.length} threads`,
    ).toHaveCount(comments.length);
    for (const [index, comment] of comments.entries()) {
      await expect(
        this.threads.nth(index),
        `Thread ${index + 1} of the list reads "${comment}"`,
      ).toContainText(comment);
    }
  }

  /** Checks that the list shows its empty state and no thread. */
  async checkCommentsListIsEmpty() {
    await expect(this.threads, 'Comments list has no threads').toHaveCount(0);
    await expect(
      this.emptyState,
      'Comments list shows its empty state',
    ).toBeVisible();
  }

  /**
   * Checks the filter shown on the list's dropdown.
   * @param mode Label of the selected filter, e.g. 'Show all comments'.
   */
  async checkFilterIs(mode: CommentsFilterName) {
    await expect(
      this.modeDropdownButton,
      `Comments list shows "${mode}"`,
    ).toHaveText(mode);
  }
}
