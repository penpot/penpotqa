import { BaseComponent } from '@pages/base-component';
import { LayerSearchComponent } from '@pages/workspace/left-sidebar/layer-search-component';
import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Titles of a layer's lock button: they name the action, so a locked layer shows "Unlock".
 */
export const LayerLockTitle = {
  Locked: 'Unlock',
  Unlocked: 'Lock',
} as const;

/**
 * Titles of a layer's eye button: they name the action, so a hidden layer shows "Show".
 */
export const LayerVisibilityTitle = {
  Hidden: 'Show',
  Visible: 'Hide',
} as const;

/**
 * Layers panel of the left sidebar (the layer tree).
 *
 * Most of its locators and methods still live in LayersPanelPage and move here
 * progressively.
 */
export class LayersPanelComponent extends BaseComponent {
  readonly layerRows: Locator;
  readonly search: LayerSearchComponent;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.layerRows = root.getByTestId('layer-row');
    this.search = new LayerSearchComponent(page, root);
  }

  /**
   * Returns the row of a layer in the tree.
   * @param name Layer name exactly as shown in the panel.
   */
  getLayerRow(name: string): Locator {
    return this.layerRows.filter({
      has: this.page.getByText(name, { exact: true }),
    });
  }

  /**
   * Selects a layer by clicking its name (its parent must be expanded).
   * @param name Layer name exactly as shown in the panel; the first match is used.
   */
  async selectLayer(name: string) {
    await this.getLayerRow(name).first().getByText(name, { exact: true }).click();
    await expect(
      this.getLayerRow(name).first(),
      `Layer "${name}" is selected`,
    ).toBeChecked();
  }

  /**
   * Selects all the layers with the same name, which sit together: clicks the first
   * one and Shift+clicks the last one.
   * @param name Layer name exactly as shown in the panel.
   */
  async shiftSelectLayersNamed(name: string) {
    const rows = this.getLayerRow(name);
    await rows.first().getByText(name, { exact: true }).click();
    await rows
      .last()
      .getByText(name, { exact: true })
      .click({ modifiers: ['Shift'] });
  }

  /**
   * Adds a layer to the current selection with Ctrl+click.
   * @param name Layer name exactly as shown in the panel; the first match is used.
   */
  async addLayerToSelection(name: string) {
    await this.getLayerRow(name)
      .first()
      .getByText(name, { exact: true })
      .click({ modifiers: ['ControlOrMeta'] });
    await this.checkLayerWithNameIsSelected(name);
  }

  /**
   * Opens the shape context menu of a layer with a right-click on its row.
   * @param name Layer name exactly as shown in the panel; the first match is used.
   */
  async openLayerContextMenu(name: string) {
    await this.getLayerRow(name)
      .first()
      .getByText(name, { exact: true })
      .click({ button: 'right' });
  }

  /**
   * Renames a layer by double-clicking its name and typing the new one. Unlike
   * LayersPanelPage.renameLayerViaRightClick, it works when several layers share the name.
   * @param name Current layer name exactly as shown; the first (topmost) match is renamed.
   * @param newName Name to give the layer.
   */
  async renameLayer(name: string, newName: string) {
    await this.getLayerRow(name).first().getByText(name, { exact: true }).dblclick();
    const input = this.layerRows.getByRole('textbox');
    await input.fill(newName);
    await input.press('Enter');
    await expect(
      this.getLayerRow(newName),
      `Layer "${name}" is renamed to "${newName}"`,
    ).toHaveCount(1);
  }

  /**
   * Checks how many layers in the tree are main components (rows with the component icon).
   * @param count Expected number of main components.
   */
  async checkMainComponentCount(count: number) {
    await expect(
      this.layerRows.filter({ has: this.page.getByTestId('icon-component') }),
      `${count} main component(s) in the layers tree`,
    ).toHaveCount(count);
  }

  /**
   * Checks the order of the layer rows in the tree, from top to bottom.
   * @param names Expected layer names of every row, top first.
   */
  async checkLayerOrder(names: string[]) {
    await expect(
      this.layerRows,
      `Layers are ordered ${names.join(', ')} from top to bottom`,
    ).toHaveText(names);
  }

  /**
   * Returns the lock button of a layer row, found by its `title` (its only accessible name, see LayerLockTitle).
   * @param name Layer name exactly as shown in the panel.
   * @param locked Whether the layer is currently locked.
   */
  getLayerLockButton(name: string, locked: boolean): Locator {
    return this.getLayerRow(name).getByTitle(
      locked ? LayerLockTitle.Locked : LayerLockTitle.Unlocked,
      { exact: true },
    );
  }

  /**
   * Locks or unlocks a layer from its row (the button only shows on hover).
   * @param name Layer name exactly as shown in the panel.
   * @param locked Whether the layer is currently locked.
   */
  async toggleLayerLock(name: string, locked = false) {
    await this.getLayerRow(name).hover();
    await this.getLayerLockButton(name, locked).click();
  }

  /**
   * Checks whether a layer is locked, from its row's lock button.
   * @param name Layer name exactly as shown in the panel.
   * @param locked Expected state.
   */
  async checkLayerLocked(name: string, locked = true) {
    await expect(
      this.getLayerLockButton(name, locked),
      `Layer "${name}" is ${locked ? 'locked' : 'unlocked'}`,
    ).toBeAttached();
  }

  /**
   * Checks whether a layer name is being edited in the panel (its name input is shown).
   * @param editing Expected state.
   */
  async checkLayerNameInputVisible(editing = true) {
    await expect(
      this.layerRows.getByRole('textbox'),
      editing ? 'A layer name is being edited' : 'No layer name is being edited',
    ).toHaveCount(editing ? 1 : 0);
  }

  /**
   * Returns the eye button of a layer row, found by its `title` (its only accessible name, see LayerVisibilityTitle).
   * @param name Layer name exactly as shown in the panel.
   * @param hidden Whether the layer is currently hidden.
   */
  getLayerVisibilityButton(name: string, hidden: boolean): Locator {
    return this.getLayerRow(name).getByTitle(
      hidden ? LayerVisibilityTitle.Hidden : LayerVisibilityTitle.Visible,
      { exact: true },
    );
  }

  /**
   * Checks whether a layer is hidden, from its row's eye button.
   * @param name Layer name exactly as shown in the panel.
   * @param hidden Expected state.
   */
  async checkLayerHidden(name: string, hidden = true) {
    await expect(
      this.getLayerVisibilityButton(name, hidden),
      `Layer "${name}" is ${hidden ? 'hidden' : 'shown'}`,
    ).toBeAttached();
  }

  /**
   * Returns the child layer rows of a layer. A collapsed parent doesn't render its
   * children, so it is expanded first; they sit in a `children-<id>` container next
   * to the parent's row.
   * @param parent Parent layer name exactly as shown in the panel; the first match is used.
   * @param parentIcon Icon id (without the `icon-` prefix, e.g. `board`) the parent row must show, to tell apart layers with the same name; default: any.
   */
  private async getChildLayerRows(parent: string, parentIcon?: string) {
    const parentRows = this.getLayerRow(parent);
    const parentRow = (
      parentIcon
        ? parentRows.filter({ has: this.page.getByTestId(`icon-${parentIcon}`) })
        : parentRows
    ).first();
    const toggle = parentRow.getByTestId('toggle-content');
    await toggle.waitFor({ state: 'visible' });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
      await toggle.click();
    }
    const parentId = await parentRow.getAttribute('id');
    return this.root.getByTestId(`children-${parentId}`).getByTestId('layer-row');
  }

  /**
   * Checks that a layer is inside another one.
   * @param child Child layer name exactly as shown in the panel.
   * @param parent Parent layer name exactly as shown in the panel.
   * @param parentIcon Icon id (without the `icon-` prefix, e.g. `board`) the parent row must show, to tell apart layers with the same name; default: any.
   */
  async checkLayerIsChildOf(child: string, parent: string, parentIcon?: string) {
    const children = await this.getChildLayerRows(parent, parentIcon);
    await expect(
      children.filter({ has: this.page.getByText(child, { exact: true }) }),
      `Layer "${child}" is inside "${parent}"`,
    ).not.toHaveCount(0);
  }

  /**
   * Checks how many layers are inside another one (all levels below it).
   * @param parent Parent layer name exactly as shown in the panel; the first (topmost) match is used.
   * @param count Expected number of layers inside it.
   */
  async checkChildLayerCount(parent: string, count: number) {
    await expect(
      await this.getChildLayerRows(parent),
      `${count} layer(s) inside "${parent}"`,
    ).toHaveCount(count);
  }

  /**
   * Checks how many layer rows are selected in the panel (rows are checkboxes with `aria-checked`).
   * @param count Expected number of selected rows.
   */
  async checkSelectedLayersCount(count: number) {
    await expect(
      this.layerRows.and(this.page.getByRole('checkbox', { checked: true })),
      `${count} layer(s) are selected in the layers panel`,
    ).toHaveCount(count);
  }

  /**
   * Checks whether a layer is selected (rows are checkboxes named after the layer).
   * @param name Layer name exactly as shown in the panel.
   * @param selected Whether the layer should be selected; default: true. When false,
   *   it also passes if the layer isn't in the tree.
   */
  async checkLayerWithNameIsSelected(name: string, selected = true) {
    const selectedRow = this.root.getByRole('checkbox', {
      name,
      exact: true,
      checked: true,
    });
    selected
      ? await expect(selectedRow, `Layer "${name}" is selected`).toBeVisible()
      : await expect(selectedRow, `Layer "${name}" is not selected`).toBeHidden();
  }

  /**
   * Checks whether a layer is in the tree (its parent must be expanded).
   * @param name Layer name exactly as shown in the panel.
   * @param visible Whether the layer should be in the tree; default: true.
   */
  async checkLayerRowIsVisible(name: string, visible = true) {
    await expect(
      this.getLayerRow(name),
      `Layer "${name}" is ${visible ? '' : 'not '}in the layers panel`,
    ).toHaveCount(visible ? 1 : 0);
  }

  /**
   * Checks whether a layer's row shows an icon, which tells the layer's type
   * (e.g. an ellipse flattened into a path shows the path icon).
   * @param name Layer name exactly as shown in the panel.
   * @param icon Icon id without the `icon-` prefix, e.g. `path`.
   * @param visible Whether the icon should be shown; default: true.
   */
  async checkLayerIconIsVisible(name: string, icon: string, visible = true) {
    const layerIcon = this.getLayerRow(name).getByTestId(`icon-${icon}`);
    if (visible) {
      await expect(
        layerIcon,
        `Layer "${name}" shows the "${icon}" icon`,
      ).toBeVisible();
    } else {
      await expect(
        layerIcon,
        `Layer "${name}" doesn't show the "${icon}" icon`,
      ).toBeHidden();
    }
  }
}
