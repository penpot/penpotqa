import { ViewModePage } from '@pages/view-mode/view-mode-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { MainPage } from '@pages/workspace/main-page';
import { PagesPanelPage } from '@pages/workspace/panels-features/pages-panel-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

const defaultNameBoard = 'Board';
const fileName = 'New File 1';
let pagesPanelPage: PagesPanelPage;
let viewModePage: ViewModePage;
let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  pagesPanelPage = new PagesPanelPage(page);
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  await demoAccountFileTest.slow();
});

demoAccountFileTest(
  qase([685], 'Click view mode (From right top click) - no boards created'),
  async ({ workspacePage }) => {
    await demoAccountFileTest.step(
      'Open view mode from the top right button',
      async () => {
        viewModePage = await workspacePage.openViewMode('button');
      },
    );

    await demoAccountFileTest.step(
      'Verify view mode page is displayed',
      async () => {
        await viewModePage.checkEmptyStateIsVisible();
        await viewModePage.viewerHeader.checkCurrentPageIs(fileName, 'Page 1');
        await viewModePage.viewerHeader.checkSectionIsSelected('Interactions');
        await expect(viewModePage.layout).toHaveScreenshot(
          'no-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([688], 'Click view mode (From shortcut G+V) - board is created'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step('Create board', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
    });

    await demoAccountFileTest.step(
      'Open view mode from the G+V shortcut',
      async () => {
        viewModePage = await workspacePage.openViewMode('shortcut');
      },
    );

    await demoAccountFileTest.step(
      'Verify view mode page is displayed',
      async () => {
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 1,
        });
        await viewModePage.checkCurrentBoardDisplaySizeIs({
          width: 100,
          height: 100,
        });
        await viewModePage.viewerHeader.checkSectionIsSelected('Interactions');
        await viewModePage.viewerHeader.checkScalePercent(100);
        await expect(viewModePage.layout).toHaveScreenshot(
          'view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([690], 'Full screen on/off'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step('Create board and open view mode', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
      viewModePage = await workspacePage.openViewMode();
    });

    await demoAccountFileTest.step('Enter and exit full screen mode', async () => {
      await viewModePage.enterFullScreen();
      await viewModePage.checkFullScreenIsOn(true);
      await viewModePage.exitFullScreen();
    });

    await demoAccountFileTest.step(
      'Verify view mode page is displayed',
      async () => {
        await viewModePage.checkFullScreenIsOn(false);
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 1,
        });
        await viewModePage.viewerHeader.checkScalePercent(100);
        await expect(viewModePage.layout).toHaveScreenshot(
          'view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([698], 'Click arrows to navigate to other boards'),
  async ({ mainPage, workspacePage }) => {
    let firstBoardId: string;
    let secondBoardId: string;

    await demoAccountFileTest.step(
      'Create two boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        viewModePage = await workspacePage.openViewMode();
      },
    );

    await demoAccountFileTest.step('Verify first board is displayed', async () => {
      await viewModePage.checkCurrentBoardIs({
        name: defaultNameBoard,
        index: 1,
        total: 2,
      });
      firstBoardId = await viewModePage.getCurrentBoardId();
      await expect(viewModePage.layout).toHaveScreenshot(
        'first-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Navigate to next board with the next arrow and verify',
      async () => {
        await viewModePage.clickNext();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 2,
          total: 2,
        });
        secondBoardId = await viewModePage.getCurrentBoardId();
        await expect(viewModePage.layout).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate back to previous board with the prev arrow and verify',
      async () => {
        await viewModePage.clickPrev();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 2,
        });
        await viewModePage.checkCurrentBoardIdIs(firstBoardId);
        await expect(viewModePage.layout).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate to next board with the next arrow again and verify',
      async () => {
        await viewModePage.clickNext();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 2,
          total: 2,
        });
        await viewModePage.checkCurrentBoardIdIs(secondBoardId);
        await expect(viewModePage.layout).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate back to previous board with the prev arrow again and verify',
      async () => {
        await viewModePage.clickPrev();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 2,
        });
        await viewModePage.checkCurrentBoardIdIs(firstBoardId);
        await expect(viewModePage.layout).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([700], 'Click Back icon to reset view'),
  async ({ mainPage, workspacePage }) => {
    let firstBoardId: string;

    await demoAccountFileTest.step(
      'Create three boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        await mainPage.createDefaultBoardByCoordinates(100, 100);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 3);
        viewModePage = await workspacePage.openViewMode();
      },
    );

    await demoAccountFileTest.step('Verify first board is displayed', async () => {
      await viewModePage.checkCurrentBoardIs({
        name: defaultNameBoard,
        index: 1,
        total: 3,
      });
      firstBoardId = await viewModePage.getCurrentBoardId();
      await expect(viewModePage.layout).toHaveScreenshot(
        'first-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Navigate to second board and verify',
      async () => {
        await viewModePage.clickNext();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 2,
          total: 3,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate to third board and verify',
      async () => {
        await viewModePage.clickNext();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 3,
          total: 3,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'third-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Click Back icon and verify view resets to first board',
      async () => {
        await viewModePage.clickFirstBoard();
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 3,
        });
        await viewModePage.checkCurrentBoardIdIs(firstBoardId);
        await expect(viewModePage.layout).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([699], 'Click board dropdown to navigate to other boards'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step(
      'Create two boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        viewModePage = await workspacePage.openViewMode();
      },
    );

    await demoAccountFileTest.step(
      'Open board dropdown and verify its options',
      async () => {
        await viewModePage.viewerHeader.openBoardDropdown();
        await viewModePage.thumbnails.checkThumbnailsAreOpen();
        await viewModePage.thumbnails.checkBoardNamesAre([
          defaultNameBoard,
          defaultNameBoard,
        ]);
        await viewModePage.thumbnails.checkSelectedBoardIs(0);
        await expect(viewModePage.layout).toHaveScreenshot(
          'board-dropdown-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select second board from dropdown and verify',
      async () => {
        await viewModePage.thumbnails.selectBoard(1);
        await viewModePage.thumbnails.checkSelectedBoardIs(1);
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 2,
          total: 2,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'second-board-selected-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select first board from dropdown and verify',
      async () => {
        await viewModePage.thumbnails.selectBoard(0);
        await viewModePage.thumbnails.checkSelectedBoardIs(0);
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 2,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'first-board-selected-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([689], 'Interactions dropdown'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step(
      'Create two boards with a prototype connection and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        await workspacePage.rightSidebar.clickTab('prototype');
        await workspacePage.prototypeOverlay.dragNewConnectorTo(300, 300);
        await mainPage.waitForChangeIsSaved();
        viewModePage = await workspacePage.openViewMode();
      },
    );

    await demoAccountFileTest.step(
      'Open interactions dropdown and verify default options',
      async () => {
        await viewModePage.viewerHeader.openInteractionsDropdown();
        await viewModePage.viewerHeader.checkInteractionsDropdownOptionsAre(
          'Show interactions on click',
        );
        await expect(
          viewModePage.viewerHeader.interactionsDropdown,
        ).toHaveScreenshot('show-on-click-interactions-options-default-image.png');
      },
    );

    await demoAccountFileTest.step(
      'Enable Show interactions option and verify',
      async () => {
        await viewModePage.viewerHeader.selectInteractionsMode('Show interactions');
        await viewModePage.viewerHeader.closeInteractionsDropdown();
        await expect(viewModePage.layout).toHaveScreenshot(
          'show-interactions-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Open interactions dropdown again and verify show options',
      async () => {
        await viewModePage.viewerHeader.openInteractionsDropdown();
        await viewModePage.viewerHeader.checkInteractionsDropdownOptionsAre(
          'Show interactions',
        );
        await expect(
          viewModePage.viewerHeader.interactionsDropdown,
        ).toHaveScreenshot('interactions-show-options-image.png');
      },
    );

    await demoAccountFileTest.step(
      'Enable Show on click interactions option and verify',
      async () => {
        await viewModePage.viewerHeader.selectInteractionsMode(
          'Show interactions on click',
        );
        await viewModePage.viewerHeader.checkInteractionsDropdownOptionsAre(
          'Show interactions on click',
        );
        await expect(viewModePage.layout).toHaveScreenshot(
          'show-on-click-interactions-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Close interactions dropdown and verify board state',
      async () => {
        await viewModePage.viewerHeader.closeInteractionsDropdown();
        await expect(viewModePage.layout).toHaveScreenshot(
          'show-on-click-interactions-board-view-mode-page-image2.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([691], 'Change scale'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step('Create board and open view mode', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
      viewModePage = await workspacePage.openViewMode();
    });

    await demoAccountFileTest.step(
      'Open scale dropdown and verify its options',
      async () => {
        await viewModePage.viewerHeader.openScaleDropdown();
        await viewModePage.viewerHeader.checkScaleDropdownOptionsAre(100);
        await expect(viewModePage.viewerHeader.scaleDropdown).toHaveScreenshot(
          'scale-dropdown-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step('Zoom in and verify', async () => {
      await viewModePage.viewerHeader.zoomIn();
      await viewModePage.viewerHeader.checkScalePercent(130);
      await viewModePage.checkCurrentBoardDisplaySizeIs({ width: 130, height: 130 });
      await expect(viewModePage.layout).toHaveScreenshot(
        'downscale-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step('Reset scale, zoom out and verify', async () => {
      await viewModePage.viewerHeader.resetZoom();
      await viewModePage.viewerHeader.checkScalePercent(100);
      await viewModePage.viewerHeader.zoomOut();
      await viewModePage.viewerHeader.checkScalePercent(76.92);
      await viewModePage.checkCurrentBoardDisplaySizeIs({ width: 77, height: 77 });
      await expect(viewModePage.layout).toHaveScreenshot(
        'upscale-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Select Fit scale option and verify',
      async () => {
        await viewModePage.viewerHeader.selectScaleOption('Fit - Scale down to fit');
        await viewModePage.checkCurrentBoardDisplaySizeIs({
          width: 921,
          height: 921,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'fit-scale-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select Fill scale option and verify',
      async () => {
        await viewModePage.viewerHeader.selectScaleOption('Fill - Scale to fill');
        await viewModePage.checkCurrentBoardDisplaySizeIs({
          width: 1920,
          height: 1920,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'fill-scale-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select Full screen scale option and verify',
      async () => {
        await viewModePage.viewerHeader.selectScaleOption('Full screen');
        await viewModePage.checkFullScreenIsOn(true);
        await expect(viewModePage.fullScreenSection).toHaveScreenshot(
          'full-screen-scale-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Reset scale from full screen mode and verify default scale',
      async () => {
        await viewModePage.showFullScreenHeader();
        await viewModePage.viewerHeader.resetZoom();
        await viewModePage.viewerHeader.checkScalePercent(100);
        await viewModePage.checkCurrentBoardDisplaySizeIs({
          width: 100,
          height: 100,
        });
        await viewModePage.checkFullScreenIsOn(true);
        await expect(viewModePage.fullScreenSection).toHaveScreenshot(
          'full-screen-default-scale-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([708], 'Page dropdown'),
  async ({ mainPage, workspacePage }) => {
    await demoAccountFileTest.step(
      'Create board and a second page and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await pagesPanelPage.clickAddPageButton();
        await workspacePage.leftSidebar.pages.confirmPageName();
        await mainPage.waitForChangeIsSaved();
        await pagesPanelPage.clickOnPageOnLayersPanel(1);
        viewModePage = await workspacePage.openViewMode();
      },
    );

    await demoAccountFileTest.step(
      'Open page dropdown and verify its options',
      async () => {
        await viewModePage.viewerHeader.openPageDropdown();
        await viewModePage.viewerHeader.checkPageDropdownOptionsAre(
          ['Page 1', 'Page 2'],
          'Page 1',
        );
        await expect(viewModePage.viewerHeader.pageDropdown).toHaveScreenshot(
          'page-list-image.png',
        );
      },
    );

    await demoAccountFileTest.step('Select Page 2 and verify', async () => {
      await viewModePage.viewerHeader.selectPage('Page 2');
      await viewModePage.viewerHeader.checkCurrentPageIs(fileName, 'Page 2');
      await viewModePage.checkEmptyStateIsVisible();
      await expect(viewModePage.layout).toHaveScreenshot(
        'view-mode-2page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Open page dropdown again and verify its options',
      async () => {
        await viewModePage.viewerHeader.openPageDropdown();
        await viewModePage.viewerHeader.checkPageDropdownOptionsAre(
          ['Page 1', 'Page 2'],
          'Page 2',
        );
        await expect(viewModePage.viewerHeader.pageDropdown).toHaveScreenshot(
          'page-list-image2.png',
        );
      },
    );

    await demoAccountFileTest.step('Select Page 1 and verify', async () => {
      await viewModePage.viewerHeader.selectPage('Page 1');
      await viewModePage.viewerHeader.checkCurrentPageIs(fileName, 'Page 1');
      await viewModePage.checkCurrentBoardIs({
        name: defaultNameBoard,
        index: 1,
        total: 1,
      });
      await expect(viewModePage.layout).toHaveScreenshot(
        'view-mode-1page-image.png',
      );
    });
  },
);

demoAccountFileTest(
  qase([705], 'Edit file'),
  async ({ page, mainPage, workspacePage }) => {
    await demoAccountFileTest.step('Create board and open view mode', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
      await designPanelPage.changeHeightAndWidthForLayer('200', '200');
      await mainPage.waitForChangeIsSaved();
      viewModePage = await workspacePage.openViewMode();
    });

    await demoAccountFileTest.step(
      'Click Edit button and verify it switches to the workspace',
      async () => {
        await viewModePage.clickEditWithWorkspaceOpen(page);
        await viewModePage.checkOpenTabCountIs(2);
      },
    );

    await demoAccountFileTest.step(
      'Close workspace tab and reopen it from view mode',
      async () => {
        await page.close();
        const workspaceTab = await viewModePage.clickEditToOpenNewTab();
        mainPage = new MainPage(workspaceTab);
        layersPanelPage = new LayersPanelPage(workspaceTab);
        await mainPage.waitForViewportVisible();
      },
    );

    await demoAccountFileTest.step('Verify workspace page is opened', async () => {
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
      await expect(mainPage.viewport).toHaveScreenshot('main-page-opened.png', {
        mask: mainPage.maskViewport(),
      });
    });
  },
);
