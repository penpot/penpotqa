import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { ViewModePage } from '@pages/workspace/view-mode-page';
import { PrototypeOverlayComponent } from '@pages/workspace/viewport/prototype-overlay-component';
import { demoAccountFileTest } from 'fixtures';

type PrototypeFixtures = {
  prototypeOverlay: PrototypeOverlayComponent;
  layersPanelPage: LayersPanelPage;
  viewModePage: ViewModePage;
};

// Fresh demo account (WASM) with a blank file open in the workspace. The
// Prototype tab is not opened, so tests can draw their boards first.
// `viewModePage` drives the workspace tab; view mode itself opens in a popup.
// The workspace handles (`workspacePage`, `prototypeTab`…) come from
// demoAccountFileTest.
export const prototypeTest = demoAccountFileTest.extend<PrototypeFixtures>({
  prototypeOverlay: async ({ workspacePage }, use) =>
    use(workspacePage.prototypeOverlay),
  layersPanelPage: async ({ page }, use) => use(new LayersPanelPage(page)),
  viewModePage: async ({ page }, use) => use(new ViewModePage(page)),
});
