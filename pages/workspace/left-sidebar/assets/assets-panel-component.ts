import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/**
 * The Assets tab of the left sidebar: the local library and the linked shared
 * libraries, each with its components, colors and typographies. Most of its
 * actions still live in the legacy AssetsPanelPage and move here progressively.
 */
export class AssetsPanelComponent extends BaseComponent {
  /**
   * @param page - The workspace page.
   * @param root - The "Assets" tab panel.
   */
  constructor(page: Page, root: Locator) {
    super(page, root);
  }

  /**
   * Expands a collapsed group of assets by clicking its title, e.g. the
   * "Avatars" group of a library's components. Groups nested in it stay
   * collapsed.
   * @param groupName - Name of the group, exactly as shown in its title.
   */
  async expandGroup(groupName: string) {
    await this.root.getByRole('button', { name: groupName, exact: true }).click();
  }

  /**
   * Checks a component is listed in the Assets tab, with its block and group
   * already expanded.
   * @param componentName - Full name of the component, with its group path,
   *   e.g. 'Avatars / Card'.
   */
  async checkComponentIsVisible(componentName: string) {
    // In grid view the name label only shows on hover, so check the card that
    // holds it. The card has no role or test id, so it is found by class
    const componentCard = this.root
      .locator('[class*="component-item-grid "]')
      .filter({ has: this.page.getByTitle(componentName, { exact: true }) });
    await expect(
      componentCard,
      `Component "${componentName}" is listed in the Assets tab`,
    ).toBeVisible();
  }
}
