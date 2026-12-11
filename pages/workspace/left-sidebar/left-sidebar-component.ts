import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page } from '@playwright/test';
import { AssetsPanelComponent } from '@pages/workspace/left-sidebar/assets/assets-panel-component';
import { LayersPanelComponent } from '@pages/workspace/left-sidebar/layers-panel-component';
import { MainMenuComponent } from '@pages/workspace/left-sidebar/main-menu-component';
import { PagesPanelComponent } from '@pages/workspace/left-sidebar/pages-panel-component';

export class LeftSidebarComponent extends BaseComponent {
  readonly mainMenu: MainMenuComponent;
  /** Pages block, found by its CSS class because it has no role or test id. */
  readonly pages: PagesPanelComponent;
  readonly layersTab: LayersPanelComponent;
  readonly assetsTab: AssetsPanelComponent;

  constructor(page: Page, root: Locator) {
    super(page, root);

    this.mainMenu = new MainMenuComponent(
      page,
      root.locator('[class*="left_header__menu-section"]'),
    );
    this.pages = new PagesPanelComponent(
      page,
      root.locator('[class*="sidebar_sitemap__sitemap"]'),
    );
    this.layersTab = new LayersPanelComponent(page, root.getByTestId('layer-tree'));
    this.assetsTab = new AssetsPanelComponent(
      page,
      root.getByRole('tabpanel', { name: 'Assets' }),
    );
  }
}
