import { ViewModePage } from '@pages/view-mode/view-mode-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { InspectPanelPage } from '@pages/workspace/inspect-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { ViewModePage as LegacyViewModePage } from '@pages/workspace/view-mode-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let viewModePage: LegacyViewModePage;
let viewer: ViewModePage;
let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  viewModePage = new LegacyViewModePage(page);
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  await demoAccountFileTest.slow();
});

demoAccountFileTest(
  qase([706], 'Switch to Inspect view'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step('Create board and open view mode', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible('Board', 1);
      viewer = await workspacePage.openViewMode();
    });

    await demoAccountFileTest.step('Open Inspect tab and verify', async () => {
      await viewer.viewerHeader.openSection('Inspect');
      await viewer.viewerHeader.checkSectionIsSelected('Inspect');
      await viewer.inspectTab.checkInspectSidebarIsVisible();
      await viewer.inspectTab.checkLayerInfo('Board', 'Board');
      await viewer.inspectTab.checkSelectedViews('HEX', 'Styles');
      await expect(viewer.layout).toHaveScreenshot(
        'view-mode-inspect-page-image.png',
      );
    });

    await demoAccountFileTest.step('Open Interactions tab and verify', async () => {
      await viewer.viewerHeader.openSection('Interactions');
      await viewer.viewerHeader.checkSectionIsSelected('Interactions');
      await viewer.inspectTab.checkInspectSidebarIsVisible(false);
      await viewer.checkCurrentBoardIs({ name: 'Board', index: 1, total: 1 });
      await expect(viewer.layout).toHaveScreenshot(
        'view-mode-interactions-page-image.png',
      );
    });
  },
);

demoAccountFileTest(
  qase([717], 'Inspect functionality - Export'),
  async ({ mainPage }) => {
    let inspectPanelPage: InspectPanelPage;

    await demoAccountFileTest.step(
      'Create board with a rectangle inside it',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await designPanelPage.changeHeightAndWidthForLayer('200', '200');
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultRectangleByCoordinates(320, 320);
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.dragAndDropComponentToBoard('Rectangle');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Open view mode and Inspect > Computed tab',
      async () => {
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new LegacyViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
        await viewModePage.openInspectTab();
        inspectPanelPage = new InspectPanelPage(newPage);
        await inspectPanelPage.openComputedTab();
      },
    );

    await demoAccountFileTest.step(
      'Add export for the element and verify',
      async () => {
        await viewModePage.exportSection.clickAddExportButton();
        await viewModePage.exportSection.checkExportRow('PNG', '1x');
        await viewModePage.exportSection.checkExportElementButton(
          'Export 1 element',
        );
      },
    );

    await demoAccountFileTest.step('Export the element', async () => {
      await viewModePage.exportSection.exportElement();
    });
  },
);

demoAccountFileTest(
  qase([1785], 'Switch between layers from left menu'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create board with image, rectangle, ellipse, text and path layers',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(200, 200);
        await designPanelPage.changeHeightAndWidthForLayer('500', '700');
        await mainPage.waitForChangeIsSaved();
        await mainPage.uploadImage('images/mini_sample.jpg');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.dragAndDropComponentToBoard('mini_sample');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultRectangleByCoordinates(220, 220);
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.dragAndDropComponentToBoard('Rectangle');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultEllipseByCoordinates(330, 220, true);
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.dragAndDropComponentToBoard('Ellipse');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultTextLayerByCoordinates(220, 330);
        await layersPanelPage.dragAndDropComponentToBoard('Hello world!');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createSmallClosedPathByCoordinates(330, 330);
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.dragAndDropComponentToBoard('Path');
        await mainPage.waitForChangeIsUnsaved();
        await mainPage.waitForChangeIsSaved();
      },
    );

    let inspectPanelPage: InspectPanelPage;

    await demoAccountFileTest.step('Open view mode and Inspect tab', async () => {
      const newPage = await viewModePage.clickViewModeShortcut();
      viewModePage = new LegacyViewModePage(newPage);
      await viewModePage.waitForViewerSection(45000);
      layersPanelPage = new LayersPanelPage(newPage);
      inspectPanelPage = new InspectPanelPage(newPage);
      await viewModePage.openInspectTab();
    });

    await demoAccountFileTest.step('Select Rectangle layer and verify', async () => {
      await layersPanelPage.clickLayerOnLayersTab('Rectangle');
      await inspectPanelPage.checkSelectedLayerName('Rectangle');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Height');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Left');
    });

    await demoAccountFileTest.step('Select Ellipse layer and verify', async () => {
      await layersPanelPage.clickLayerOnLayersTab('Ellipse');
      await inspectPanelPage.checkSelectedLayerName('Ellipse');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Height');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Left');
    });

    await demoAccountFileTest.step('Select text layer and verify', async () => {
      await layersPanelPage.clickLayerOnLayersTab('Hello world!');
      await inspectPanelPage.checkSelectedLayerName('Hello world!');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Height');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Left');
    });

    await demoAccountFileTest.step('Select Path layer and verify', async () => {
      await layersPanelPage.clickLayerOnLayersTab('Path');
      await inspectPanelPage.checkSelectedLayerName('Path');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Height');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Left');
    });

    await demoAccountFileTest.step('Select image layer and verify', async () => {
      await layersPanelPage.clickLayerOnLayersTab('mini_sample');
      await inspectPanelPage.checkSelectedLayerName('mini_sample');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Height');
      await inspectPanelPage.checkPropertyRowHasPixelValue('Left');
    });
  },
);

demoAccountFileTest(qase([1787], 'Copy layout and paste'), async ({ mainPage }) => {
  await demoAccountFileTest.step('Create board', async () => {
    await mainPage.createDefaultBoardByCoordinates(300, 300);
    await designPanelPage.changeHeightAndWidthForLayer('200', '200');
    await mainPage.waitForChangeIsSaved();
  });

  await demoAccountFileTest.step(
    'Open view mode and Inspect > Computed tab',
    async () => {
      const newPage = await viewModePage.clickViewModeShortcut();
      viewModePage = new LegacyViewModePage(newPage);
      await viewModePage.waitForViewerSection(45000);
      layersPanelPage = new LayersPanelPage(newPage);
      await viewModePage.openInspectTab();
      const inspectPanelPage = new InspectPanelPage(newPage);
      await inspectPanelPage.openComputedTab();
    },
  );

  await demoAccountFileTest.step(
    'Copy width and verify it is copied to clipboard',
    async () => {
      await viewModePage.copyWidth();
      await viewModePage.inspectTab.checkComputedGeometryIsCopied('Width');
      await viewModePage.inspectTab.checkComputedGeometryHasValue('Width', '200px');
      await viewModePage.inspectTab.checkComputedGeometryHasValue('Height', '200px');
      await viewModePage.inspectTab.checkComputedGeometryHasValue(
        'Border radius',
        '0px 0px 0px 0px',
      );
      await viewModePage.inspectTab.checkComputedFillHasColor('#FFFFFF', '100%');
      await viewModePage.checkBuffer('width: 200px;', viewModePage.page);
    },
  );
});
