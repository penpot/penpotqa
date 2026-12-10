import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { MainPage } from '@pages/workspace/main-page';
import { PagesPanelPage } from '@pages/workspace/panels-features/pages-panel-page';
import { ViewModePage } from '@pages/workspace/view-mode-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

const defaultNameBoard = 'Board';
let pagesPanelPage: PagesPanelPage;
let viewModePage: ViewModePage;
let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  pagesPanelPage = new PagesPanelPage(page);
  viewModePage = new ViewModePage(page);
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  await demoAccountFileTest.slow();
});

demoAccountFileTest(
  qase([685], 'Click view mode (From right top click) - no boards created'),
  async () => {
    await demoAccountFileTest.step(
      'Open view mode from the top right button',
      async () => {
        const newPage = await viewModePage.clickViewModeButton();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step(
      'Verify view mode page is displayed',
      async () => {
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'no-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([688], 'Click view mode (From shortcut G+V) - board is created'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step('Create board', async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
    });

    await demoAccountFileTest.step(
      'Open view mode from the G+V shortcut',
      async () => {
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step(
      'Verify view mode page is displayed',
      async () => {
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(qase([690], 'Full screen on/off'), async ({ mainPage }) => {
  await demoAccountFileTest.step('Create board and open view mode', async () => {
    await mainPage.createDefaultBoardByCoordinates(300, 300);
    await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
    const newPage = await viewModePage.clickViewModeShortcut();
    viewModePage = new ViewModePage(newPage);
    await viewModePage.waitForViewerSection(45000);
  });

  await demoAccountFileTest.step('Enter and exit full screen mode', async () => {
    await viewModePage.clickFullScreenButton();
    await viewModePage.exitFullScreenMode();
  });

  await demoAccountFileTest.step('Verify view mode page is displayed', async () => {
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'view-mode-page-image.png',
    );
  });
});

demoAccountFileTest(
  qase([698], 'Click arrows to navigate to other boards'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create two boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step('Verify first board is displayed', async () => {
      await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
        'first-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Navigate to next board with the next arrow and verify',
      async () => {
        await viewModePage.clickNextButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate back to previous board with the prev arrow and verify',
      async () => {
        await viewModePage.clickPrevButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate to next board with the next arrow again and verify',
      async () => {
        await viewModePage.clickNextButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate back to previous board with the prev arrow again and verify',
      async () => {
        await viewModePage.clickPrevButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([700], 'Click Back icon to reset view'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create three boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        await mainPage.createDefaultBoardByCoordinates(100, 100);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 3);
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step('Verify first board is displayed', async () => {
      await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
        'first-board-view-mode-page-image.png',
      );
    });

    await demoAccountFileTest.step(
      'Navigate to second board and verify',
      async () => {
        await viewModePage.clickNextButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'second-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Navigate to third board and verify',
      async () => {
        await viewModePage.clickNextButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'third-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Click Back icon and verify view resets to first board',
      async () => {
        await viewModePage.clickResetButton();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'first-board-view-mode-page-image.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([699], 'Click board dropdown to navigate to other boards'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create two boards and open view mode',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        await mainPage.createDefaultBoardByCoordinates(500, 500);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 2);
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step(
      'Open board dropdown and verify its options',
      async () => {
        await viewModePage.clickSelectBoardDropdown();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'board-dropdown-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select second board from dropdown and verify',
      async () => {
        await viewModePage.selectSecondBoard();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'second-board-selected-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Select first board from dropdown and verify',
      async () => {
        await viewModePage.selectFirstBoard();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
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
        const newPage = await viewModePage.clickViewModeShortcut();
        viewModePage = new ViewModePage(newPage);
        await viewModePage.waitForViewerSection(45000);
      },
    );

    await demoAccountFileTest.step(
      'Open interactions dropdown and verify default options',
      async () => {
        await viewModePage.clickInteractionsDropdown();
        await expect(viewModePage.interactionsDropdownOptions).toHaveScreenshot(
          'show-on-click-interactions-options-default-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Enable Show interactions option and verify',
      async () => {
        await viewModePage.selectShowInteractionsOptions();
        await viewModePage.clickInteractionsDropdown();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'show-interactions-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Open interactions dropdown again and verify show options',
      async () => {
        await viewModePage.clickInteractionsDropdown();
        await expect(viewModePage.interactionsDropdownOptions).toHaveScreenshot(
          'interactions-show-options-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Enable Show on click interactions option and verify',
      async () => {
        await viewModePage.selectShowOnClickInteractionsOptions();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'show-on-click-interactions-board-view-mode-page-image.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Open interactions dropdown once more and verify board state',
      async () => {
        await viewModePage.clickInteractionsDropdown();
        await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
          'show-on-click-interactions-board-view-mode-page-image2.png',
        );
      },
    );
  },
);

demoAccountFileTest(qase([691], 'Change scale'), async ({ mainPage }) => {
  await demoAccountFileTest.step('Create board and open view mode', async () => {
    await mainPage.createDefaultBoardByCoordinates(300, 300);
    await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
    const newPage = await viewModePage.clickViewModeShortcut();
    viewModePage = new ViewModePage(newPage);
    await viewModePage.waitForViewerSection(45000);
  });

  await demoAccountFileTest.step(
    'Open scale dropdown and verify its options',
    async () => {
      await viewModePage.openScaleDropdown();
      await expect(viewModePage.scaleDropdownOptions).toHaveScreenshot(
        'scale-dropdown-view-mode-page-image.png',
      );
    },
  );

  await demoAccountFileTest.step('Downscale board and verify', async () => {
    await viewModePage.clickDownscaleButton();
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'downscale-board-view-mode-page-image.png',
    );
  });

  await demoAccountFileTest.step(
    'Reset scale and upscale board and verify',
    async () => {
      await viewModePage.clickResetScaleButton();
      await viewModePage.openScaleDropdown();
      await viewModePage.clickUpscaleButton();
      await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
        'upscale-board-view-mode-page-image.png',
      );
    },
  );

  await demoAccountFileTest.step('Select Fit scale option and verify', async () => {
    await viewModePage.selectFitScaleOptions();
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'fit-scale-board-view-mode-page-image.png',
    );
  });

  await demoAccountFileTest.step('Select Fill scale option and verify', async () => {
    await viewModePage.openScaleDropdown();
    await viewModePage.selectFillScaleOptions();
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'fill-scale-board-view-mode-page-image.png',
    );
  });

  await demoAccountFileTest.step(
    'Select Full screen scale option and verify',
    async () => {
      await viewModePage.openScaleDropdown();
      await viewModePage.selectFullScreenScaleOptions();
      await expect(viewModePage.fullScreenSection).toHaveScreenshot(
        'full-screen-scale-board-view-mode-page-image.png',
      );
    },
  );

  await demoAccountFileTest.step(
    'Reset scale from full screen mode and verify default scale',
    async () => {
      await viewModePage.showFullScreenHeader();
      await viewModePage.openScaleDropdown();
      await viewModePage.clickResetScaleButton();
      await expect(viewModePage.fullScreenSection).toHaveScreenshot(
        'full-screen-default-scale-board-view-mode-page-image.png',
      );
    },
  );
});

demoAccountFileTest(qase([708], 'Page dropdown'), async ({ mainPage }) => {
  await demoAccountFileTest.step(
    'Create board and a second page and open view mode',
    async () => {
      await mainPage.createDefaultBoardByCoordinates(300, 300);
      await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
      await pagesPanelPage.clickAddPageButton();
      await mainPage.waitForChangeIsSaved();
      const newPage = await viewModePage.clickViewModeShortcut();
      viewModePage = new ViewModePage(newPage);
      await viewModePage.waitForViewerSection(45000);
    },
  );

  await demoAccountFileTest.step(
    'Open page dropdown and verify its options',
    async () => {
      await viewModePage.openPageDropdown();
      await expect(viewModePage.pageDropdownOptions).toHaveScreenshot(
        'page-list-image.png',
      );
    },
  );

  await demoAccountFileTest.step('Select Page 2 and verify', async () => {
    await viewModePage.selectPageByName('Page 2');
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'view-mode-2page-image.png',
    );
  });

  await demoAccountFileTest.step(
    'Open page dropdown again and verify its options',
    async () => {
      await viewModePage.openPageDropdown();
      await expect(viewModePage.pageDropdownOptions).toHaveScreenshot(
        'page-list-image2.png',
      );
    },
  );

  await demoAccountFileTest.step('Select Page 1 and verify', async () => {
    await viewModePage.selectPageByName('Page 1');
    await expect(viewModePage.viewerLayoutSection).toHaveScreenshot(
      'view-mode-1page-image.png',
    );
  });
});

demoAccountFileTest(qase([705], 'Edit file'), async ({ page, mainPage }) => {
  await demoAccountFileTest.step('Create board and open view mode', async () => {
    await mainPage.createDefaultBoardByCoordinates(300, 300);
    await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
    await designPanelPage.changeHeightAndWidthForLayer('200', '200');
    await mainPage.waitForChangeIsSaved();

    const newPage = await viewModePage.clickViewModeShortcut();
    viewModePage = new ViewModePage(newPage);
    await viewModePage.waitForViewerSection(45000);
  });

  await demoAccountFileTest.step(
    'Click Edit button and verify it switches to the workspace',
    async () => {
      await viewModePage.clickEditButton();
      const newPage = viewModePage.page;
      await newPage.waitForTimeout(2000);
      await viewModePage.isPageSwitched(newPage);
    },
  );

  await demoAccountFileTest.step(
    'Close workspace tab and reopen it from view mode',
    async () => {
      await page.close();
      const oldPage = await viewModePage.clickEditButton(false);
      mainPage = new MainPage(oldPage!);
      await mainPage.waitForViewportVisible();
    },
  );

  await demoAccountFileTest.step('Verify workspace page is opened', async () => {
    await expect(mainPage.viewport).toHaveScreenshot('main-page-opened.png', {
      mask: mainPage.maskViewport(),
    });
  });
});
