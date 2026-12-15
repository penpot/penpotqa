import { BasePage } from '@pages/base-page';
import { CommentsSidebarComponent } from '@pages/view-mode/comments-sidebar-component';
import { ShareDialogComponent } from '@pages/view-mode/share-dialog-component';
import { ThumbnailsComponent } from '@pages/view-mode/thumbnails-component';
import { ViewerHeaderComponent } from '@pages/view-mode/viewer-header-component';
import { InspectTabComponent } from '@pages/workspace/right-sidebar/inspect-tab-component';
import { type Locator, type Page, expect } from '@playwright/test';

/**
 * View mode (`?screen=viewer`): the header, the board shown with its navigation
 * arrows and counter, the board thumbnails, the comments list, the Inspect sidebar
 * and the Share dialog.
 *
 * The viewer draws the board shown into a canvas, so DOM checks tell which board is
 * shown and at what size, not what it looks like.
 */
export class ViewModePage extends BasePage {
  readonly layout: Locator;
  readonly viewerSection: Locator;
  readonly prevButton: Locator;
  readonly nextButton: Locator;
  readonly firstBoardButton: Locator;
  readonly boardCounter: Locator;
  readonly emptyState: Locator;
  /** Canvas of the board shown, `id="screenshot-<board id>"`. */
  readonly currentBoard: Locator;
  readonly fullScreenSection: Locator;
  readonly commentsLayer: Locator;
  readonly loginDialog: Locator;

  readonly viewerHeader: ViewerHeaderComponent;
  readonly thumbnails: ThumbnailsComponent;
  readonly commentsSidebar: CommentsSidebarComponent;
  readonly inspectTab: InspectTabComponent;
  readonly shareDialog: ShareDialogComponent;

  constructor(page: Page) {
    super(page);
    this.layout = page.locator('#viewer-layout');
    this.viewerSection = this.layout.locator('#viewer-section');
    this.prevButton = this.viewerSection.getByRole('button', {
      name: 'Previous',
      exact: true,
    });
    this.nextButton = this.viewerSection.getByRole('button', {
      name: 'Next',
      exact: true,
    });
    this.firstBoardButton = this.viewerSection.getByRole('button', {
      name: 'Go to the first board',
    });
    this.boardCounter = this.viewerSection.locator('span[class*="viewer__counter"]');
    this.emptyState = this.viewerSection.getByText('No boards found on the page.');
    this.currentBoard = this.viewerSection.locator('canvas[id^="screenshot-"]');
    this.fullScreenSection = page.locator(
      'section[class*="main_ui_viewer__fullscreen"]',
    );
    this.loginDialog = page.locator('div[class*="dialog-login"]');
    this.commentsLayer = this.viewerSection.locator(
      'div[class*="viewer-comments-container"]',
    );

    this.viewerHeader = new ViewerHeaderComponent(
      page,
      this.layout.getByRole('banner'),
    );
    this.thumbnails = new ThumbnailsComponent(
      page,
      this.layout.locator('section[class*="viewer-thumbnails"]'),
    );
    this.commentsSidebar = new CommentsSidebarComponent(
      page,
      this.viewerSection.locator('div[class*="comments__settings-bar-inside"]'),
    );
    this.inspectTab = new InspectTabComponent(
      page,
      this.layout.locator('aside[class*="inspect_right_sidebar"]'),
    );
    this.shareDialog = new ShareDialogComponent(
      page,
      page.locator('div[class*="share-link-dialog"]'),
    );
  }

  /**
   * Waits until the viewer has loaded: the board shown, or the empty state on a page
   * without boards.
   * @param timeout Maximum time to wait, in milliseconds. Defaults to 45 s: the first
   * load of a file can be slow.
   */
  async waitForLoaded(timeout = 45000) {
    await expect(
      this.currentBoard.or(this.emptyState),
      'Viewer shows a board or its empty state',
    ).toBeVisible({ timeout });
  }

  /** Goes to the next board with the right arrow. */
  async clickNext() {
    await this.nextButton.click();
  }

  /** Goes to the previous board with the left arrow. */
  async clickPrev() {
    await this.prevButton.click();
  }

  /** Goes back to the first board with the reset button next to the counter. */
  async clickFirstBoard() {
    await this.firstBoardButton.click();
  }

  /** Enters full screen mode with the header button. */
  async enterFullScreen() {
    await this.viewerHeader.fullScreenButton.click();
    await this.fullScreenSection.hover();
  }

  /**
   * Shows the header in full screen mode, where it stays hidden above the screen
   * until the pointer hovers the top edge.
   */
  async showFullScreenHeader() {
    await this.page.mouse.move(100, 5);
    await expect(
      this.viewerHeader.scaleDropdownButton,
      'Viewer header is shown',
    ).toBeInViewport();
  }

  /** Leaves full screen mode with the header button. */
  async exitFullScreen() {
    await this.showFullScreenHeader();
    await this.viewerHeader.fullScreenButton.click();
  }

  /**
   * Clicks the board area in the Comments section: on an empty spot it starts a new
   * comment, and with a comment pop-up open it closes it.
   * @param position Point to click, relative to the board area. Defaults to its
   *   center.
   */
  async clickCommentsLayer(position?: { x: number; y: number }) {
    await this.commentsLayer.click(position ? { position } : undefined);
  }

  /**
   * Clicks Edit while the file is open in the workspace: the workspace tab goes to
   * the file instead of a new tab opening.
   * @param workspaceTab The tab the workspace is open in.
   */
  async clickEditWithWorkspaceOpen(workspaceTab: Page) {
    const navigation = workspaceTab.waitForEvent(
      'framenavigated',
      (frame) => frame === workspaceTab.mainFrame(),
    );
    await this.viewerHeader.clickEdit();
    await navigation;
  }

  /**
   * Clicks Edit when the workspace isn't open, so the file opens in a new tab.
   * @returns The workspace tab.
   */
  async clickEditToOpenNewTab(): Promise<Page> {
    const popup = this.page.waitForEvent('popup');
    await this.viewerHeader.clickEdit();
    return popup;
  }

  /**
   * Checks the board counter.
   * @param text Expected counter, e.g. "2 / 3".
   */
  async checkBoardCounterIs(text: string) {
    await expect(this.boardCounter, `Viewer shows board ${text}`).toHaveText(text);
  }

  /**
   * Checks which navigation arrows are shown: the first board has no Previous
   * arrow and the last has no Next arrow.
   * @param arrows Whether each arrow should be shown.
   */
  async checkNavigationArrowsAreVisible(arrows: { prev: boolean; next: boolean }) {
    await expect(
      this.prevButton,
      `Previous arrow is ${arrows.prev ? 'shown' : 'hidden'}`,
    ).toBeVisible({ visible: arrows.prev });
    await expect(
      this.nextButton,
      `Next arrow is ${arrows.next ? 'shown' : 'hidden'}`,
    ).toBeVisible({ visible: arrows.next });
  }

  /**
   * Checks the board shown: its name in the header, its position in the counter and
   * which arrows lead away from it.
   * @param board Board name and position, e.g. `{ name: 'Board', index: 2, total: 2 }`
   * (index from 1, as the counter shows it).
   */
  async checkCurrentBoardIs(board: { name: string; index: number; total: number }) {
    await this.viewerHeader.checkCurrentBoardNameIs(board.name);
    await this.checkBoardCounterIs(`${board.index} / ${board.total}`);
    await this.checkNavigationArrowsAreVisible({
      prev: board.index > 1,
      next: board.index < board.total,
    });
  }

  /**
   * Returns the id of the board shown, from its canvas.
   * @returns The board id.
   */
  async getCurrentBoardId(): Promise<string> {
    const id = await this.currentBoard.getAttribute('id');
    if (!id) {
      throw new Error('The board canvas has no id');
    }
    return id.replace('screenshot-', '');
  }

  /**
   * Checks that the board shown is a given board, by id. Tells apart boards with
   * the same name.
   * @param boardId Board id, as `getCurrentBoardId()` returns it.
   */
  async checkCurrentBoardIdIs(boardId: string) {
    await expect(this.currentBoard, `Viewer shows board ${boardId}`).toHaveId(
      `screenshot-${boardId}`,
    );
  }

  /**
   * Checks the size the board is shown at on screen, which follows the zoom.
   * @param size Expected width and height in screen pixels, ±1 px.
   */
  async checkCurrentBoardDisplaySizeIs(size: { width: number; height: number }) {
    await expect
      .poll(
        async () => {
          const box = await this.currentBoard.boundingBox();
          return (
            box && { width: Math.round(box.width), height: Math.round(box.height) }
          );
        },
        { message: `Board is shown at ${size.width} x ${size.height}` },
      )
      .toEqual(size);
  }

  /**
   * Checks the empty state of a page without boards: no board, counter, arrows or
   * board name.
   */
  async checkEmptyStateIsVisible() {
    await expect(
      this.emptyState,
      'Viewer says the page has no boards',
    ).toBeVisible();
    await expect(this.currentBoard, 'No board is shown').toHaveCount(0);
    await expect(this.boardCounter, 'No board counter is shown').toBeHidden();
    await this.checkNavigationArrowsAreVisible({ prev: false, next: false });
    await this.viewerHeader.checkBoardNameIsEmpty();
  }

  /**
   * Checks whether the viewer is in full screen mode.
   * @param on Whether full screen should be on.
   */
  async checkFullScreenIsOn(on: boolean) {
    await expect(this.layout, `Full screen is ${on ? 'on' : 'off'}`).toHaveAttribute(
      'data-fullscreen',
      String(on),
    );
  }

  /**
   * Checks whether the viewer is shown, e.g. not when a share link no longer works.
   * @param visible Whether it should be shown. Defaults to true.
   */
  async checkViewerIsVisible(visible = true) {
    await expect(
      this.viewerSection,
      `Viewer is ${visible ? 'shown' : 'not shown'}`,
    ).toBeVisible({ visible });
  }

  /**
   * Checks that the viewer route asks to log in, as it does for a visitor without
   * access, e.g. on a destroyed share link.
   */
  async checkLoginDialogIsVisible() {
    await expect(this.loginDialog, 'Login dialog is shown').toBeVisible();
    await expect(
      this.loginDialog.getByPlaceholder('Work email', { exact: true }),
      'Login dialog asks for the email',
    ).toBeVisible();
  }

  /**
   * Checks how many tabs are open in the viewer's browser context, e.g. that Edit
   * reused the workspace tab instead of opening a new one.
   * @param count Expected number of tabs.
   */
  async checkOpenTabCountIs(count: number) {
    await expect
      .poll(() => this.page.context().pages().length, {
        message: `${count} tabs are open`,
      })
      .toBe(count);
  }

  /**
   * Checks whether the Inspect sidebar is shown.
   * @param visible Whether it should be shown. Defaults to true.
   */
  async checkInspectSidebarIsVisible(visible = true) {
    await expect(
      this.inspectTab.root,
      `Inspect sidebar is ${visible ? 'shown' : 'hidden'}`,
    ).toBeVisible({ visible });
  }
}
