import { ExportFormat } from '@pages/components/export-section-component';
import type { Rgba } from '@pages/workspace/exported-svg-page';
import { exportTest } from '@tests/panels-features/export/export-fixture';
import {
  ExporterLayer,
  ExporterPage,
  RED,
  SHADOW_RECT_CENTER,
} from '@tests/panels-features/export/test-exporter-file';
import { qase } from 'playwright-qase-reporter/playwright';

exportTest.use({ exporterPage: ExporterPage.Shadows });

exportTest(
  qase(
    [3935],
    'SVG export follows the active renderer when WebGL rendering is toggled',
  ),
  async ({ workspacePage, layersPanelPage, exportedSvgPage }) => {
    const exportSection = workspacePage.rightSidebar.designTab.export;

    await exportTest.step(
      `Export "${ExporterLayer.Shadow}" as SVG with WebGL rendering on`,
      async () => {
        await layersPanelPage.clickLayerOnLayersTab(ExporterLayer.Shadow);
        await workspacePage.leftSidebar.layersTab.checkLayerWithNameIsSelected(
          ExporterLayer.Shadow,
        );
        await exportSection.addExportWithFormat(ExportFormat.SVG);
        const result = await exportSection.exportElement();
        exportSection.checkExportedInBrowser(result);
        await exportedSvgPage.open(result.download);
        exportedSvgPage.checkFileName('Shadow.svg');
        await exportedSvgPage.checkPixel(
          SHADOW_RECT_CENTER.webgl,
          RED,
          'Red rectangle is shown',
        );
      },
    );

    await exportTest.step(
      'Disable "WebGL rendering (beta)" in Main menu > Preferences',
      async () => {
        await workspacePage.toggleWebglRenderingViaMainMenu(false);
      },
    );

    await exportTest.step(
      `Export "${ExporterLayer.Shadow}" again with the classic renderer`,
      async () => {
        await layersPanelPage.clickLayerOnLayersTab(ExporterLayer.Shadow);
        await workspacePage.leftSidebar.layersTab.checkLayerWithNameIsSelected(
          ExporterLayer.Shadow,
        );
        const result = await exportSection.exportElement();
        exportSection.checkExportedByBackend(result);
        await exportedSvgPage.open(result.download);
        exportedSvgPage.checkFileName('Shadow.svg');
        await exportedSvgPage.checkPixel(
          SHADOW_RECT_CENTER.classic,
          RED,
          'Red rectangle is shown',
        );
      },
    );
  },
);

exportTest.describe('From a blank file', () => {
  exportTest.use({ penpotFile: undefined });

  const ellipseName = 'Ellipse';
  const ellipseFill = '#B1B2B5';
  const ellipseColor: Rgba = { r: 0xb1, g: 0xb2, b: 0xb5, a: 255 };

  exportTest(
    qase([348], 'Export ellipse (SVG) with and without suffix'),
    async ({ mainPage, workspacePage, exportedSvgPage }) => {
      const exportSection = workspacePage.rightSidebar.designTab.export;

      await exportTest.step('Create a default ellipse and select it', async () => {
        await mainPage.createDefaultEllipseByCoordinates(200, 300);
        await workspacePage.leftSidebar.layersTab.checkLayerWithNameIsSelected(
          ellipseName,
        );
      });

      await exportTest.step('Add an SVG export without suffix', async () => {
        await exportSection.addExportWithFormat(ExportFormat.SVG);
        await exportSection.checkExportSuffix('');
      });

      await exportTest.step('Export the ellipse', async () => {
        const result = await exportSection.exportElement();
        exportSection.checkExportedInBrowser(result);
        await exportedSvgPage.open(result.download);
        exportedSvgPage.checkFileName(`${ellipseName}.svg`);
      });

      await exportTest.step(
        `Check the content of "${ellipseName}.svg"`,
        async () => {
          exportedSvgPage.checkXmlDeclaration();
          await exportedSvgPage.checkSize(100, 100);
          await exportedSvgPage.checkViewBox('0 0 100 100');
          await exportedSvgPage.checkSingleEllipse(
            { x: 50, y: 50 },
            50,
            50,
            ellipseFill,
          );
          await exportedSvgPage.checkNoScreenshotIds();
        },
      );

      await exportTest.step(
        `Compare "${ellipseName}.svg" with the canvas`,
        async () => {
          await exportedSvgPage.checkPixel(
            { x: 50, y: 50 },
            ellipseColor,
            'Grey circle is shown',
          );
          await exportedSvgPage.checkPixel(
            { x: 3, y: 3 },
            'transparent',
            'Nothing shows outside the circle',
          );
        },
      );

      await exportTest.step(
        'Export the ellipse with the "testSVG" suffix',
        async () => {
          await exportSection.fillExportSuffix('testSVG');
          const { download } = await exportSection.exportElement();
          await exportedSvgPage.open(download);
          exportedSvgPage.checkFileName(`${ellipseName}testSVG.svg`);
          await exportedSvgPage.checkSingleEllipse(
            { x: 50, y: 50 },
            50,
            50,
            ellipseFill,
          );
        },
      );
    },
  );
});
