import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/** Layer search of the Layers tab: search button, Find… input and close button. */
export class LayerSearchComponent extends BaseComponent {
  readonly searchButton: Locator;
  readonly searchInput: Locator;
  readonly closeSearchButton: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    this.searchButton = root.getByRole('button', { name: 'Search' });
    this.searchInput = root.getByRole('textbox', { name: 'Find…' });
    this.closeSearchButton = root.getByRole('button', { name: 'Close' });
  }

  async openLayerSearchBar() {
    await this.searchButton.click();
  }

  async searchLayer(name: string) {
    await this.searchInput.fill(name);
  }

  async clearLayerSearchBar() {
    await this.searchInput.clear();
  }

  /**
   * Checks the text in the search input, i.e. the search still applied.
   * @param text Expected search text.
   */
  async checkSearchText(text: string) {
    await expect(this.searchInput, `Layer search is "${text}"`).toHaveValue(text);
  }

  async closeLayerSearch() {
    await this.closeSearchButton.click();
    await expect(this.searchInput, 'Layer search bar should be closed').toBeHidden();
  }
}
