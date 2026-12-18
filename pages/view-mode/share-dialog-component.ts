import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';
import { escapeRegExp } from 'helpers/escape-regexp';

/** Who can comment on, or inspect, a shared prototype. */
export const SharePermission = {
  TeamMembers: 'Only team members',
  AllUsers: 'All Penpot users',
} as const;

export type SharePermissionName =
  (typeof SharePermission)[keyof typeof SharePermission];

/**
 * "Share prototypes" dialog of the viewer. It renders in the modal portal, outside
 * the viewer layout, and has no dialog role, so it's rooted on its class.
 */
export class ShareDialogComponent extends BaseComponent {
  readonly heading: Locator;
  readonly closeButton: Locator;
  readonly getLinkButton: Locator;
  readonly linkField: Locator;
  readonly copyLinkButton: Locator;
  readonly destroyLinkButton: Locator;
  readonly managePermissionsButton: Locator;
  readonly commentPermission: Locator;
  readonly inspectPermission: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.heading = root.getByRole('heading', { name: 'Share prototypes' });
    this.closeButton = root.getByRole('button', { name: 'Close' });
    this.getLinkButton = root.getByRole('button', { name: 'Get link' });
    this.linkField = root.getByRole('textbox', {
      name: 'Shareable link will appear here',
    });
    this.copyLinkButton = root.getByRole('button', { name: 'Copy link' });
    this.destroyLinkButton = root.getByRole('button', { name: 'Destroy link' });
    this.managePermissionsButton = root.getByRole('button', {
      name: 'Manage permissions',
    });
    this.commentPermission = root.locator('[role="combobox"][class*="who-comment"]');
    this.inspectPermission = root.locator('[role="combobox"][class*="who-inspect"]');
  }

  /**
   * Returns the checkbox that shares a page.
   * @param name Page name, e.g. 'Page 1'.
   * @returns The page's checkbox.
   */
  pageCheckbox(name: string): Locator {
    const escaped = escapeRegExp(name);
    return this.root.getByRole('checkbox', {
      name: new RegExp(`^${escaped}( \\(current\\))?$`),
    });
  }

  /**
   * Creates the share link.
   * @returns The link.
   */
  async getLink(): Promise<string> {
    await this.getLinkButton.click();
    await expect(this.linkField, 'Share link is created').toHaveValue(/share-id=/);
    return this.linkField.inputValue();
  }

  /** Copies the share link to the clipboard. */
  async copyLink() {
    await this.copyLinkButton.click();
  }

  /** Destroys the share link: the first click asks for confirmation. */
  async destroyLink() {
    await this.destroyLinkButton.click();
    await this.destroyLinkButton.click();
  }

  /** Opens the permissions part of the dialog, if it's closed. */
  async openPermissions() {
    if (
      (await this.managePermissionsButton.getAttribute('aria-expanded')) !== 'true'
    ) {
      await this.managePermissionsButton.click();
    }
  }

  /**
   * Sets who can comment on the shared prototype.
   * @param permission Option label, e.g. 'All Penpot users'.
   */
  async setCommentPermission(permission: SharePermissionName) {
    await this.openPermissions();
    await this.commentPermission.click();
    await this.page.getByRole('option', { name: permission }).click();
  }

  /**
   * Sets who can inspect the code of the shared prototype.
   * @param permission Option label, e.g. 'All Penpot users'.
   */
  async setInspectPermission(permission: SharePermissionName) {
    await this.openPermissions();
    await this.inspectPermission.click();
    await this.page.getByRole('option', { name: permission }).click();
  }

  /** Closes the dialog. */
  async close() {
    await this.closeButton.click();
    await expect(this.heading, 'Share dialog is closed').toBeHidden();
  }

  /**
   * Checks whether the dialog is open.
   * @param open Whether it should be open. Defaults to true.
   */
  async checkShareDialogIsOpen(open = true) {
    await expect(
      this.heading,
      `Share dialog is ${open ? 'open' : 'closed'}`,
    ).toBeVisible({ visible: open });
  }

  /**
   * Checks the share link: when there is one, the field shows it with Copy and
   * Destroy; when there isn't, only Get link is offered.
   * @param created Whether a link should exist.
   */
  async checkLinkIsCreated(created: boolean) {
    if (created) {
      await expect(this.linkField, 'Share link is shown').toHaveValue(/share-id=/);
      await expect(this.copyLinkButton, 'Copy link is offered').toBeVisible();
      await expect(this.destroyLinkButton, 'Destroy link is offered').toBeVisible();
      await expect(this.getLinkButton, 'Get link is not offered').toBeHidden();
    } else {
      await expect(this.getLinkButton, 'Get link is offered').toBeVisible();
      await expect(this.linkField, 'No share link is shown').toBeHidden();
      await expect(
        this.destroyLinkButton,
        'Destroy link is not offered',
      ).toBeHidden();
    }
  }

  /**
   * Checks the permissions of the share link.
   * @param permissions Who can comment and who can inspect code.
   */
  async checkPermissionsAre(permissions: {
    comment: SharePermissionName;
    inspect: SharePermissionName;
  }) {
    await expect(
      this.commentPermission,
      `"${permissions.comment}" can comment`,
    ).toHaveText(permissions.comment);
    await expect(
      this.inspectPermission,
      `"${permissions.inspect}" can inspect code`,
    ).toHaveText(permissions.inspect);
  }

  /**
   * Checks which pages the link shares.
   * @param pages Whether each page is shared, by page name.
   */
  async checkSharedPagesAre(pages: Record<string, boolean>) {
    for (const [name, shared] of Object.entries(pages)) {
      await expect(
        this.pageCheckbox(name),
        `Page "${name}" is ${shared ? '' : 'not '}shared`,
      ).toBeChecked({ checked: shared });
    }
  }
}
