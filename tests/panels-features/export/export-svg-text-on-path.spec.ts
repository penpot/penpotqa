import { ExportFormat } from '@pages/components/export-section-component';
import { exportTest } from '@tests/panels-features/export/export-fixture';

// No Qase case yet for this feature: wrap the title in qase([<id>], …) once QA
// creates it.

const TEXT = 'Hello world!';

exportTest.use({ penpotFile: undefined });

exportTest(
  'SVG export of a text on a path draws the letters along the path',
  async ({ mainPage, workspacePage, layersTab, designTab, exportedSvgPage }) => {
    await exportTest.step('Setup: attach a text to an ellipse', async () => {
      await mainPage.createDefaultTextLayerByCoordinates(400, 300);
      await layersTab.selectLayer(TEXT);
      await mainPage.createDefaultEllipseByCoordinates(700, 500);
      await layersTab.checkLayerRowIsVisible('Ellipse');
      await layersTab.selectLayer('Ellipse');
      await layersTab.addLayerToSelection(TEXT);
      await layersTab.openLayerContextMenu(TEXT);
      await workspacePage.contextMenu.clickItem('Attach text to path');
      await designTab.textPath.checkTextIsOnPath();
    });

    await exportTest.step('Export the text as SVG', async () => {
      await designTab.export.addExportWithFormat(ExportFormat.SVG);
      const result = await designTab.export.exportElement();
      designTab.export.checkExportedInBrowser(result);
      await exportedSvgPage.open(result.download);
    });

    await exportTest.step('Verify the letters follow the ellipse', async () => {
      await exportedSvgPage.checkLettersFollowCurve('Helloworld!');
    });
  },
);
