import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { PathEditorPage } from '@pages/workspace/toolbar/path-editor/path-editor-page';
import { demoAccountFileTest } from 'fixtures';

type PathFixtures = {
  pathEditorPage: PathEditorPage;
  layersPanelPage: LayersPanelPage;
  designPanelPage: DesignPanelPage;
};

// Fresh demo account with a blank file open in the workspace, for tests that
// draw their own shapes. The workspace handles (`workspacePage`, `layersTab`…)
// come from demoAccountFileTest.
export const pathTest = demoAccountFileTest.extend<PathFixtures>({
  pathEditorPage: async ({ page }, use) => use(new PathEditorPage(page)),
  layersPanelPage: async ({ page }, use) => use(new LayersPanelPage(page)),
  designPanelPage: async ({ page }, use) => use(new DesignPanelPage(page)),
});

// Same, with documents/shapes/straight-curved-path.penpot open instead of a blank file
// (see ./straight-curved-path.ts). The path editor is not opened, so tests can
// prepare the canvas first.
export const pathEditorTest = pathTest.extend({
  penpotFile: 'documents/shapes/straight-curved-path.penpot',
});
