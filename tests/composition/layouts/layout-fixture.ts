import { ColorPalettePage } from '@pages/workspace/color-palette-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { InspectPanelPage } from '@pages/workspace/inspect-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { LayoutOverlayComponent } from '@pages/workspace/viewport/layout-overlay-component';
import { demoAccountFileTest } from 'fixtures';

type LayoutFixtures = {
  layoutOverlay: LayoutOverlayComponent;
  designPanelPage: DesignPanelPage;
  layersPanelPage: LayersPanelPage;
  inspectPanelPage: InspectPanelPage;
  colorPalettePage: ColorPalettePage;
};

// Fresh demo account with a blank file open in the workspace, plus the page
// objects the flex and grid layout specs use. The layout sections come from the
// shared `designTab` (`designTab.layoutContainer`, `layoutItem`, `gridCell`).
export const layoutTest = demoAccountFileTest.extend<LayoutFixtures>({
  layoutOverlay: async ({ workspacePage }, use) => use(workspacePage.layoutOverlay),
  designPanelPage: async ({ page }, use) => use(new DesignPanelPage(page)),
  layersPanelPage: async ({ page }, use) => use(new LayersPanelPage(page)),
  inspectPanelPage: async ({ page }, use) => use(new InspectPanelPage(page)),
  colorPalettePage: async ({ page }, use) => use(new ColorPalettePage(page)),
});
