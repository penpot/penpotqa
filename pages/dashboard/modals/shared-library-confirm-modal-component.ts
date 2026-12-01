import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/**
 * What the modal confirms, with the texts it shows for each: its title, its
 * question and the label of its confirm button.
 */
export const SharedLibraryAction = {
  delete: {
    title: 'Deleting file',
    question: 'Are you sure you want to delete this file?',
    confirm: 'Delete file',
  },
  move: {
    title: 'Move library',
    question: 'Are you sure you want to move this library?',
    confirm: 'Move',
  },
  unpublish: {
    title: 'Unpublish library',
    question: 'Are you sure you want to unpublish this library?',
    confirm: 'Unpublish',
  },
} as const;

export type SharedLibraryActionName = keyof typeof SharedLibraryAction;

/**
 * The modal Penpot shows before deleting a shared library, moving it to another
 * team or unpublishing it. Only its title, question and confirm button change
 * with the action (see `SharedLibraryAction`). When files use the library, it
 * lists them under "This library is activated here:" and warns that the assets
 * they already use stay in them; otherwise it says "It isn't activated in any
 * file.".
 */
export class SharedLibraryConfirmModalComponent extends BaseComponent {
  readonly title: Locator;
  readonly usedInMessage: Locator;
  readonly usedInFiles: Locator;
  readonly assetsKeptNotice: Locator;

  /** @param page - The page the modal opens on. */
  constructor(page: Page) {
    super(page, page.locator('#portal-container-modal'));
    this.title = this.root.getByRole('heading', { level: 2 });
    this.usedInMessage = this.root.getByText('This library is activated here:');
    this.usedInFiles = this.root.getByRole('listitem');
    this.assetsKeptNotice = this.root.getByRole('alert');
  }

  /**
   * Checks the modal confirms an action on a library that the given files use,
   * and warns that the assets they already use stay in them.
   *
   * @param action - What the modal confirms, e.g. 'unpublish'.
   * @param fileNames - Files listed as using the library, in any order.
   */
  async checkLibraryUsedInFiles(
    action: SharedLibraryActionName,
    fileNames: string[],
  ) {
    const { title, question } = SharedLibraryAction[action];
    await expect(this.title, `The modal is titled "${title}"`).toHaveText(title);
    // While it loads, the modal also shows "It isn't activated in any file." as
    // a level-3 heading, so the question is found by its text
    await expect(
      this.root.getByRole('heading', { level: 3, name: question }),
      `The modal asks "${question}"`,
    ).toBeVisible();
    await expect(
      this.usedInMessage,
      'The modal says where the library is used',
    ).toBeVisible();
    await expect
      .poll(
        async () =>
          (await this.usedInFiles.allInnerTexts()).map((text) => text.trim()).sort(),
        {
          message: `The modal lists the files that use the library: ${fileNames.join(', ')}`,
        },
      )
      .toEqual(fileNames.map((name) => `- ${name}`).sort());
    const files = fileNames.length === 1 ? 'this file' : 'those files';
    await expect(
      this.assetsKeptNotice,
      'The modal warns that used assets stay in the files',
    ).toHaveText(
      `Assets that have already been used in ${files} will remain there (no design will be broken).`,
    );
  }

  /** Confirms the deletion with "Delete file" and waits for the modal to close. */
  async confirmDelete() {
    await this.clickConfirmButton('delete');
  }

  /** Confirms the move with "Move" and waits for the modal to close. */
  async confirmMove() {
    await this.clickConfirmButton('move');
  }

  /** Confirms with "Unpublish" and waits for the modal to close. */
  async confirmUnpublish() {
    await this.clickConfirmButton('unpublish');
  }

  /**
   * Clicks the confirm button of an action and waits for the modal to close.
   *
   * @param action - What the modal confirms.
   */
  private async clickConfirmButton(action: SharedLibraryActionName) {
    const { confirm, title } = SharedLibraryAction[action];
    await this.root.getByRole('button', { name: confirm, exact: true }).click();
    await expect(this.title, `The "${title}" modal is closed`).toBeHidden();
  }
}
