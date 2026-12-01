import { FilesGridComponent } from '@pages/dashboard/files-grid-component';
import { ColorPalettePage } from '@pages/workspace/color-palette-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { type LayersPanelComponent } from '@pages/workspace/left-sidebar/layers-panel-component';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;
let colorPalettePage: ColorPalettePage;
let layersPanel: LayersPanelComponent;
let workspacePage: WorkspacePage;
let filesGrid: FilesGridComponent;

// The header snapshots need the Share button, hidden in the personal team
demoAccountFileTest.use({ inNewTeam: true });

demoAccountFileTest.beforeEach(async ({ page }) => {
  colorPalettePage = new ColorPalettePage(page);
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  workspacePage = new WorkspacePage(page);
  layersPanel = workspacePage.leftSidebar.layers;
  filesGrid = new FilesGridComponent(page);
});

demoAccountFileTest(qase([216], 'Change color background'), async ({ mainPage }) => {
  await demoAccountFileTest.step(
    'Change the canvas background color from the Design tab',
    async () => {
      await designPanelPage.clickCanvasBackgroundColorIcon();
      await colorPalettePage.setHex('#304d6a');
      await mainPage.clickViewportTwice();
      await mainPage.waitForChangeIsSaved();
    },
  );

  await demoAccountFileTest.step(
    'Verify the canvas background color is changed',
    async () => {
      await expect(mainPage.viewport).toHaveScreenshot('color-background.png', {
        mask: mainPage.maskViewport(),
      });
    },
  );
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ mainPage }) => {
    await demoAccountFileTest.slow();
    await mainPage.clickCreateBoardButton();
    await mainPage.clickViewportTwice();
    await mainPage.waitForChangeIsSaved();
  });

  demoAccountFileTest(
    qase(
      [219],
      'Rename board on the Layers Panel (by double clicking) with valid name',
    ),
    async ({ mainPage }) => {
      const newName = 'New test board';
      const renamedName = 'renamed board';

      await demoAccountFileTest.step(
        'Rename the board by double clicking its name on the viewport',
        async () => {
          await mainPage.doubleClickCreatedBoardTitleOnCanvas();
          await mainPage.typeNameShapeLabelAndEnter(newName);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isBoardNameDisplayed(newName);
        },
      );

      await demoAccountFileTest.step(
        'Rename the board by double clicking it on the Layers panel',
        async () => {
          await layersPanelPage.doubleClickLayerOnLayersTab(newName);
          await layersPanelPage.typeNameCreatedLayerAndClickOnViewport(
            renamedName,
            900,
            100,
          );
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isBoardNameDisplayed(renamedName);
        },
      );

      await demoAccountFileTest.step(
        "Lock the board and verify it can't be renamed",
        async () => {
          // A locked layer can't be renamed (penpot/penpot#5845)
          await layersPanel.toggleLayerLock(renamedName);
          await mainPage.waitForChangeIsSaved();
          await layersPanel.checkLayerLocked(renamedName);
          await layersPanelPage.doubleClickLayerOnLayersTab(renamedName);
          await layersPanel.checkLayerNameInputVisible(false);
          await layersPanelPage.isBoardNameDisplayed(renamedName);
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [220],
      'Rename board on the Viewport (by double clicking on name) with an empty field',
    ),
    async ({ mainPage }) => {
      const defaultBoardName = 'Board';

      await demoAccountFileTest.step(
        'Clear the board name on the viewport and press Enter',
        async () => {
          await mainPage.doubleClickCreatedBoardTitleOnCanvas();
          await layersPanelPage.clickOnBackspaceAndEnter();
        },
      );

      await demoAccountFileTest.step('Verify the board is not renamed', async () => {
        await layersPanelPage.isBoardNameDisplayed(defaultBoardName);
      });
    },
  );

  demoAccountFileTest(
    qase([229], 'Add, edit and delete Stroke to board'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('Add a stroke to the board', async () => {
        await designPanelPage.clickAddStrokeButton();
        await mainPage.waitForChangeIsSaved();
        await mainPage.waitForResizeHandlerVisible();
        await expect(mainPage.viewport).toHaveScreenshot(
          'board-stroke-default.png',
          {
            mask: mainPage.maskViewport(),
          },
        );
      });

      await demoAccountFileTest.step(
        'Change the stroke color, opacity, width, position and style',
        async () => {
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.changeStrokeSettings(
            '#43E50B',
            '60',
            '10',
            'Inside',
            'Dotted',
          );
          await mainPage.waitForChangeIsSaved();
          await mainPage.waitForResizeHandlerVisible();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-stroke-inside-dotted.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.changeStrokeSettings(
            '#F5358F',
            '80',
            '5',
            'Outside',
            'Dashed',
          );
          await mainPage.waitForChangeIsSaved();
          await mainPage.waitForResizeHandlerVisible();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-stroke-outside-dashed.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.changeStrokeSettings(
            '#F5358F',
            '100',
            '3',
            'Center',
            'Solid',
          );
          await mainPage.waitForChangeIsSaved();
          await mainPage.waitForResizeHandlerVisible();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-stroke-center-solid.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.changeStrokeSettings(
            '#F5358F',
            '40',
            '4',
            'Center',
            'Mixed',
          );
          await mainPage.waitForChangeIsSaved();
          await mainPage.waitForResizeHandlerVisible();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-stroke-center-mixed.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );

      await demoAccountFileTest.step('Remove the stroke', async () => {
        await mainPage.clickCreatedBoardTitleOnCanvas();
        await designPanelPage.removeStroke();
        await mainPage.waitForChangeIsSaved();
        await mainPage.waitForResizeHandlerVisible();
        await expect(mainPage.viewport).toHaveScreenshot('board-stroke-remove.png', {
          mask: mainPage.maskViewport(),
        });
      });
    },
  );

  demoAccountFileTest(
    qase([1756], 'Absolute positioned board moving'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Add a flex layout and verify it has no gaps or paddings',
        async () => {
          await designPanelPage.changeHeightAndWidthForLayer('400', '500');
          await mainPage.pressFlexLayoutShortcut();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.checkLayoutPadding('Vertical', '0');
          await designPanelPage.checkLayoutPadding('Horizontal', '0');
          await designPanelPage.checkRowGap('0');
          await designPanelPage.checkColumnGap('0');
        },
      );

      await demoAccountFileTest.step(
        'Move a board with an ellipse into the flex layout board',
        async () => {
          await layersPanelPage.doubleClickLayerOnLayersTab('Board');
          await layersPanelPage.typeNameCreatedLayerAndEnter('Main Board');
          await mainPage.createDefaultBoardByCoordinates(200, 200);
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.changeHeightAndWidthForLayer('200', '200');
          await mainPage.waitForChangeIsSaved();
          await mainPage.createDefaultEllipseByCoordinates(220, 220);
          await layersPanelPage.dragAndDropComponentToBoard('Ellipse');
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.dragAndDropElementToElement('Board', 'Main Board');
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Set the inner board position to absolute',
        async () => {
          await designPanelPage.setFlexElementPositionAbsolute();
          await mainPage.pressHideShowRulersShortcut();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-in-flex-board.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );

      await demoAccountFileTest.step(
        'Move the absolute board and verify its content moves with it',
        async () => {
          await mainPage.clickViewportByCoordinates(300, 100, 2);
          await layersPanelPage.selectBoardChildLayer('Board');
          await designPanelPage.changeAxisXAndYForLayer('100', '100');
          await mainPage.waitForChangeIsSaved();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-in-flex-board-moved.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [241],
      'Change board size, preset and orientation (Design page in the right)',
    ),
    async ({ mainPage }) => {
      const sizePresetsOptions = [
        'APPLE',
        'iPhone 16393 x 852',
        'iPhone 16 Pro402 x 874',
        'iPhone 16 Pro Max440 x 956',
        'iPhone 16 Plus430 x 932',
        '14/15 Pro Max430 x 932',
        'iPhone 15/15 Pro393 x 852',
        'iPhone 13/14 390 x 844',
        'iPhone 14 Plus428 x 926',
        'iPhone 13 Mini375 x 812',
        'iPhone SE320 x 568',
        'iPhone 12/12 Pro390 x 844',
        'iPhone 12 Mini360 x 780',
        'iPhone 12 Pro Max428 x 926',
        'iPhone X/XS/11 Pro375 x 812',
        'iPhone XS Max/XR/11414 x 896',
        'iPad768 x 1024',
        'iPad Mini 8.3in744 x 1133',
        'iPad Pro 10.5in834 x 1112',
        'iPad Pro 11in834 x 1194',
        'iPad Pro 12.9in1027 x 1366',
        'Watch Series 10416 x 496',
        'Watch 45mm396 x 484',
        'Watch 44mm368 x 448',
        'Watch 42mm312 x 390',
        'Watch 41mm352 x 430',
        'Watch 40mm324 x 394',
        'Watch 38mm272 x 340',
        'MacBook Air1280 x 832',
        'MacBook Pro 14in1512 x 982',
        'MacBook Pro 16in1728 x 1117',
        'ANDROID',
        'Expanded1280 x 800',
        'Compact412 x 917',
        'Large360 x 800',
        'Medium700 x 840',
        'Small360 x 640',
        'Mobile360 x 640',
        'Tablet768 x 1024',
        'Google Pixel 7 Pro412 x 892',
        'Google Pixel 6a/6412 x 915',
        'Google Pixel 4a/5393 x 851',
        'Samsung Galaxy S22360 x 780',
        'Samsung Galaxy S20+384 x 854',
        'Samsung Galaxy A71/A51412 x 914',
        'MICROSOFT',
        'Surface Pro 31440 x 960',
        'Surface Pro 4/5/6/71368 x 912',
        'Surface Pro 8140 x 960',
        'ReMarkable',
        'Remarkable 21404 x 1872',
        'Remarkable Pro1620 x 2160',
        'WEB',
        'Web 12801280 x 800',
        'Web 13661366 x 768',
        'Web 10241024 x 768',
        'Web 19201920 x 1080',
        'MIXED',
        'Desktop/Wireframe1440 x 1024',
        'TV1280 x 720',
        'Slide 16:91920 x 1080',
        'Slide 4:31027 x 768',
        'PRINT (96dpi)',
        'A03179 x 4494',
        'A12245 x 3179',
        'A21587 x 2245',
        'A31123 x 1587',
        'A4794 x 1123',
        'A5559 x 794',
        'A6397 x 559',
        'Letter816 x 1054',
        'DIN Lang835 x 413',
        'SOCIAL MEDIA',
        'Instagram profile320 x 320',
        'Instagram post1080 x 1350',
        'Instagram story1080 x 1920',
        'Facebook profile720 x 720',
        'Facebook cover820 x 312',
        'Facebook post1200 x 630',
        'LinkedIn profile400 x 400',
        'LinkedIn cover1584 x 396',
        'LinkedIn post520 x 320',
        'Bluesky profile400 x 400',
        'Bluesky cover3000 x 1000',
        'Bluesky post1080 x 1350',
        'X profile400 x 400',
        'X header1500 x 500',
        'X post1024 x 512',
        'YouTube profile800 x 800',
        'YouTube banner2560 x 1440',
        'YouTube cover2048 x 1152',
        'YouTube thumb1280 x 720',
        'PENPOT',
        'File thumbnail300 x 200',
        'Template cover1390 x 781',
        'Plugin icon400 x 400',
        'Plugin cover1390 x 724',
      ];
      await demoAccountFileTest.step(
        'Open the Size presets dropdown and verify its options',
        async () => {
          await mainPage.isCreatedLayerVisible();
          await designPanelPage.checkSizePresetsOptions(sizePresetsOptions);
        },
      );

      await demoAccountFileTest.step('Select iPhone 13/14 preset', async () => {
        await designPanelPage.selectSizePresetsOption('iPhone 13/14 ');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('390');
        await designPanelPage.checkSizeHeight('844');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('844');
        await designPanelPage.checkSizeHeight('390');
      });

      await demoAccountFileTest.step('Select iPad preset', async () => {
        await designPanelPage.selectSizePresetsOption('iPad');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('768');
        await designPanelPage.checkSizeHeight('1024');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1024');
        await designPanelPage.checkSizeHeight('768');
      });

      await demoAccountFileTest.step('Select Mobile preset', async () => {
        await designPanelPage.selectSizePresetsOption('Mobile');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('360');
        await designPanelPage.checkSizeHeight('640');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('640');
        await designPanelPage.checkSizeHeight('360');
      });

      await demoAccountFileTest.step('Select Google Pixel 6a preset', async () => {
        await designPanelPage.selectSizePresetsOption('Google Pixel 6a/6');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('412');
        await designPanelPage.checkSizeHeight('915');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('915');
        await designPanelPage.checkSizeHeight('412');
      });

      await demoAccountFileTest.step('Select Samsung S22 preset', async () => {
        await designPanelPage.selectSizePresetsOption('Samsung Galaxy S22');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('360');
        await designPanelPage.checkSizeHeight('780');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('780');
        await designPanelPage.checkSizeHeight('360');
      });

      await demoAccountFileTest.step(
        'Select Surface Pro 4/5/6/7 preset',
        async () => {
          await designPanelPage.selectSizePresetsOption('Surface Pro 4/5/6/7');
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isHorizontalOrientationButtonChecked();
          await designPanelPage.checkSizeWidth('1368');
          await designPanelPage.checkSizeHeight('912');
          await designPanelPage.clickOnVerticalOrientationButton();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isVerticalOrientationButtonChecked();
          await designPanelPage.checkSizeWidth('912');
          await designPanelPage.checkSizeHeight('1368');
        },
      );

      await demoAccountFileTest.step('Select Remarkable 2 preset', async () => {
        await designPanelPage.selectSizePresetsOption('Remarkable 2');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1404');
        await designPanelPage.checkSizeHeight('1872');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1872');
        await designPanelPage.checkSizeHeight('1404');
      });

      await demoAccountFileTest.step('Select Web 1024 preset', async () => {
        await designPanelPage.selectSizePresetsOption('Web 1024');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1024');
        await designPanelPage.checkSizeHeight('768');
        await designPanelPage.clickOnVerticalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('768');
        await designPanelPage.checkSizeHeight('1024');
      });

      await demoAccountFileTest.step('Select A4 preset', async () => {
        await designPanelPage.selectSizePresetsOption('A4');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('794');
        await designPanelPage.checkSizeHeight('1123');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1123');
        await designPanelPage.checkSizeHeight('794');
      });

      await demoAccountFileTest.step('Select Instagram Story preset', async () => {
        await designPanelPage.selectSizePresetsOption('Instagram story');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1080');
        await designPanelPage.checkSizeHeight('1920');
        await designPanelPage.clickOnHorizontalOrientationButton();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('1920');
        await designPanelPage.checkSizeHeight('1080');
      });
    },
  );
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ mainPage }) => {
    await demoAccountFileTest.slow();
    const board1 = 'Board #1';
    const board2 = 'Board #2';
    await mainPage.clickCreateBoardButton();
    await mainPage.clickViewportByCoordinates(100, 150);
    await mainPage.waitForChangeIsSaved();
    await mainPage.doubleClickBoardTitleOnCanvas('Board');
    await mainPage.typeNameShapeLabelAndEnter(board1);
    await mainPage.waitForChangeIsSaved();
    await mainPage.clickCreateBoardButton();
    await mainPage.clickViewportByCoordinates(250, 300);
    await mainPage.waitForChangeIsSaved();
    await mainPage.doubleClickBoardTitleOnCanvas('Board');
    await mainPage.typeNameShapeLabelAndEnter(board2);
    await mainPage.waitForChangeIsSaved();
  });

  demoAccountFileTest(
    qase(
      [248],
      'Zoom to board by double click board icon on the list (Layers panel on the left)',
    ),
    async ({ mainPage }) => {
      const board1 = 'Board #1';
      const board2 = 'Board #2';

      await demoAccountFileTest.step(
        'Zoom to the first board by double clicking its icon on the Layers panel',
        async () => {
          await layersPanelPage.doubleClickLayerIconOnLayersTab(board1);
          await expect(mainPage.viewport).toHaveScreenshot('board-first-zoom.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );

      await demoAccountFileTest.step(
        'Zoom to the second board by double clicking its icon on the Layers panel',
        async () => {
          await layersPanelPage.doubleClickLayerIconOnLayersTab(board2);
          await expect(mainPage.viewport).toHaveScreenshot('board-second-zoom.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );
    },
  );

  demoAccountFileTest(
    qase([249], 'Hide and show board (From rightclick and icons)'),
    async ({ mainPage }) => {
      const board1 = 'Board #1';
      const board2 = 'Board #2';

      await demoAccountFileTest.step(
        'Hide the first board with its eye icon on the Layers panel',
        async () => {
          await layersPanelPage.hideUnhideLayerByIconOnLayersTab(board1);
          await mainPage.waitForChangeIsUnsaved();
          await mainPage.waitForChangeIsSaved();
          await layersPanel.checkLayerHidden(board1);
          await expect(mainPage.viewport).toHaveScreenshot('board-first-hide.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );

      await demoAccountFileTest.step(
        'Hide the second board from its right-click menu on the Layers panel',
        async () => {
          await mainPage.hideLayerViaRightClickOnLayersTab(board2);
          await mainPage.waitForChangeIsUnsaved();
          await mainPage.waitForChangeIsSaved();
          await layersPanel.checkLayerHidden(board2);
          await expect(mainPage.viewport).toHaveScreenshot('board-second-hide.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );

      await demoAccountFileTest.step(
        'Show the first board from its right-click menu on the Layers panel',
        async () => {
          await layersPanelPage.unHideLayerViaRightClickOnLayersTab(board1);
          await mainPage.waitForChangeIsUnsaved();
          await mainPage.waitForChangeIsSaved();
          await layersPanel.checkLayerHidden(board1, false);
          await expect(mainPage.viewport).toHaveScreenshot('board-first-show.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );

      await demoAccountFileTest.step(
        'Show the second board with its eye icon on the Layers panel',
        async () => {
          await layersPanelPage.hideUnhideLayerByIconOnLayersTab(board2, false);
          await mainPage.waitForChangeIsUnsaved();
          await mainPage.waitForChangeIsSaved();
          await layersPanel.checkLayerHidden(board2, false);
          await expect(mainPage.viewport).toHaveScreenshot('board-second-show.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );
    },
  );

  demoAccountFileTest(
    qase([268], "Click 'Focus on' board from right click"),
    async ({ mainPage }) => {
      const board1 = 'Board #1';
      const board2 = 'Board #2';

      await demoAccountFileTest.step(
        'Focus on the second board from its right-click menu on the viewport',
        async () => {
          await mainPage.focusBoardViaRightClickOnCanvas(board2);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isLayerPresentOnLayersTab(board1, false);
          await layersPanelPage.isLayerPresentOnLayersTab(board2, true);
          await layersPanelPage.isFocusModeOn();
          await mainPage.waitForChangeIsSaved();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-second-focus-on.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );

      await demoAccountFileTest.step(
        'Exit focus mode from the Focus mode label',
        async () => {
          await layersPanelPage.clickOnFocusModeLabel();
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isLayerPresentOnLayersTab(board1, true);
          await layersPanelPage.isLayerPresentOnLayersTab(board2, true);
          await layersPanelPage.isFocusModeOff();
        },
      );

      await demoAccountFileTest.step(
        'Focus on the first board from its right-click menu on the Layers panel',
        async () => {
          await mainPage.focusLayerViaRightClickOnLayersTab(board1);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isLayerPresentOnLayersTab(board1, true);
          await layersPanelPage.isLayerPresentOnLayersTab(board2, false);
          await layersPanelPage.isFocusModeOn();
          await expect(mainPage.viewport).toHaveScreenshot(
            'board-first-focus-on.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );

      await demoAccountFileTest.step(
        'Exit focus mode and verify both boards are back on the Layers panel',
        async () => {
          await layersPanelPage.clickOnFocusModeLabel();
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isLayerPresentOnLayersTab(board1, true);
          await layersPanelPage.isLayerPresentOnLayersTab(board2, true);
          await layersPanelPage.isFocusModeOff();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([253], 'Duplicate Board (From rightclick and Shortcut Ctrl+D)'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create the third board and rename it',
        async () => {
          const board3 = 'Board #3';
          await mainPage.clickCreateBoardButton();
          await mainPage.clickViewportByCoordinates(350, 100);
          await mainPage.waitForChangeIsSaved();
          await mainPage.doubleClickBoardTitleOnCanvas('Board');
          await mainPage.typeNameShapeLabelAndEnter(board3);
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Duplicate the first board via right click on layer in canvas',
        async () => {
          const board1 = 'Board #1';
          await mainPage.duplicateLayerViaRightClickOnCanvas(board1);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isVisibleLayersCount(4);
        },
      );

      await demoAccountFileTest.step(
        'Duplicate the second board via right click on layer in layers tab',
        async () => {
          const board2 = 'Board #2';
          await mainPage.duplicateLayerViaLayersTab(board2);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isVisibleLayersCount(5);
        },
      );

      await demoAccountFileTest.step(
        'Duplicate the third board via shortcut (Ctrl+D)',
        async () => {
          const board3 = 'Board #3';
          await layersPanelPage.selectLayerByName(board3);
          await mainPage.clickShortcutCtrlD();
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.isVisibleLayersCount(6);
        },
      );
    },
  );

  demoAccountFileTest(
    qase([266], 'Rename and delete group'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('Select the two boards', async () => {
        await mainPage.clickMainMenuButton();
        await mainPage.clickEditMainMenuItem();
        await mainPage.clickSelectAllMainMenuSubItem();
      });

      await demoAccountFileTest.step('Create group', async () => {
        await mainPage.groupLayerViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.isLayerPresentOnLayersTab('Group', true);
      });

      await demoAccountFileTest.step('Rename group', async () => {
        const groupName = 'Group boards';
        await layersPanelPage.renameSelectedLayerViaDoubleClick(groupName);
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.isLayerPresentOnLayersTab(groupName, true);
      });

      await demoAccountFileTest.step('Delete group', async () => {
        const groupName = 'Group boards';
        await mainPage.deleteLayerViaRightClickByName(groupName);
        await mainPage.waitForChangeIsSaved();
        await layersPanelPage.isLayerPresentOnLayersTab(groupName, false);
      });
    },
  );
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ mainPage }) => {
    await mainPage.createDefaultBoardByCoordinates(200, 200);
    await designPanelPage.changeHeightAndWidthForLayer('600', '600');
    await mainPage.waitForChangeIsSaved();
  });

  demoAccountFileTest(
    qase([2040], 'Resize board to fit 2 elements'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create an ellipse and a rectangle inside the board',
        async () => {
          await mainPage.createDefaultEllipseByCoordinates(210, 210, true);
          await mainPage.createDefaultRectangleByCoordinates(320, 210, true);
        },
      );

      await demoAccountFileTest.step(
        'Select the board and click Resize to fit content',
        async () => {
          await mainPage.clickViewportOnce();
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.clickOnResizeBoardToFitButton();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Verify the board fits the ellipse and the rectangle',
        async () => {
          await expect(mainPage.viewport).toHaveScreenshot(
            'resize-board-to-fit-2-elements.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2050],
      'Resize board to fit content that goes partially outside of the board',
    ),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create a rectangle partially outside the board',
        async () => {
          await mainPage.createDefaultRectangleByCoordinates(180, 350, true);
        },
      );

      await demoAccountFileTest.step(
        'Select the board and click Resize to fit content',
        async () => {
          await mainPage.clickViewportOnce();
          await mainPage.clickCreatedBoardTitleOnCanvas();
          await designPanelPage.clickOnResizeBoardToFitButton();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Verify the board fits the rectangle',
        async () => {
          await designPanelPage.checkSizeWidth('100');
          await designPanelPage.checkSizeHeight('100');
          await expect(mainPage.viewport).toHaveScreenshot(
            'resize-board-to-fit-partially-outside.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );
    },
  );
});

demoAccountFileTest(
  qase([217], 'Create board without a default size preset (Toolbar)'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Click the Board tool and verify Size presets dropdown appears',
      async () => {
        await mainPage.clickCreateBoardButton();
        await designPanelPage.checkSizePresetsDropdownVisible();
      },
    );

    await demoAccountFileTest.step(
      'Click on canvas and verify board with default size is created',
      async () => {
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await mainPage.isCreatedLayerVisible();
        await designPanelPage.checkSizeWidth('100');
        await designPanelPage.checkSizeHeight('100');
        await expect(mainPage.viewport).toHaveScreenshot('board.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );
  },
);

demoAccountFileTest(
  qase([218], 'Create a board without a default size preset (Shortcut B)'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Press B shortcut and verify Size presets dropdown appears',
      async () => {
        await mainPage.pressKeyboardShortcut('B');
        await designPanelPage.checkSizePresetsDropdownVisible();
      },
    );

    await demoAccountFileTest.step(
      'Click on canvas and verify board with default size is created',
      async () => {
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await mainPage.isCreatedLayerVisible();
        await designPanelPage.checkSizeWidth('100');
        await designPanelPage.checkSizeHeight('100');
      },
    );
  },
);

demoAccountFileTest(
  qase(
    [2389, 2390],
    'Create board with a default size preset allow to change frame orientation (Toolbar)',
  ),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      '2390 Create a board with a landscape preset switched to portrait',
      async () => {
        await mainPage.clickCreateBoardButton();
        await designPanelPage.checkSizePresetsDropdownVisible();
        await designPanelPage.selectSizePresetsOption('Expanded');
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.clickOnVerticalOrientationButton();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await mainPage.clickViewportByCoordinates(100, 150);
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('800');
        await designPanelPage.checkSizeHeight('1280');
      },
    );

    await demoAccountFileTest.step(
      '2390 Create a board with a portrait preset switched to landscape',
      async () => {
        await mainPage.clickCreateBoardButton();
        await designPanelPage.checkSizePresetsDropdownVisible();
        await designPanelPage.selectSizePresetsOption('iPhone 16 ');
        await designPanelPage.isVerticalOrientationButtonChecked();
        await designPanelPage.clickOnHorizontalOrientationButton();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await mainPage.clickViewportByCoordinates(1000, 150);
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.isHorizontalOrientationButtonChecked();
        await designPanelPage.checkSizeWidth('852');
        await designPanelPage.checkSizeHeight('393');
        await layersPanelPage.isVisibleLayersCount(2);
      },
    );

    await demoAccountFileTest.step(
      '2389 Resize the board to custom dimensions',
      async () => {
        await designPanelPage.changeHeightAndWidthForLayer('500', '750');
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.checkSizeWidth('750');
        await designPanelPage.checkSizeHeight('500');
      },
    );
  },
);

demoAccountFileTest(
  qase([2913], 'Copy board as image to clipboard'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create a board with an ellipse, rectangle and text inside',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(200, 200);
        await designPanelPage.changeHeightAndWidthForLayer('250', '250');
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultEllipseByCoordinates(210, 210, true);
        await mainPage.createDefaultRectangleByCoordinates(320, 210, true);
        await mainPage.createDefaultTextLayerByCoordinates(250, 350);
        await mainPage.clickViewportOnce();
      },
    );

    await demoAccountFileTest.step('Select the board', async () => {
      await mainPage.clickCreatedBoardTitleOnCanvas();
    });

    await demoAccountFileTest.step('Copy board as image', async () => {
      await mainPage.copyBoardAsImageViaRightClick();
    });

    await demoAccountFileTest.step('Paste board in viewport', async () => {
      await mainPage.clickViewportByCoordinates(600, 200);
      await layersPanelPage.pasteLayerViaRightClick();
      await mainPage.waitForChangeIsSaved();
    });

    await demoAccountFileTest.step('Check pasted board', async () => {
      const copiedImageName: string = 'blob';
      await layersPanelPage.isLayerNameDisplayed(copiedImageName);
      await expect(mainPage.viewport).toHaveScreenshot(
        'copied-image-from-board.png',
        {
          mask: mainPage.maskViewport(),
        },
      );
    });
  },
);

demoAccountFileTest(
  qase([257], 'Set a board as the file thumbnail and remove it'),
  async ({ mainPage, dashboardPage }) => {
    const fileName = 'New File 1';
    const board = 'Board';
    const { canvas, contextMenu } = workspacePage;
    let thumbnailSource: string | null = null;

    await demoAccountFileTest.step('Create a board', async () => {
      await mainPage.createDefaultBoardByCoordinates(200, 200);
      await layersPanel.checkLayerRowIsVisible(board);
    });

    await demoAccountFileTest.step(
      "In the Design tab → Fill section, type 'FFCC00' in the colour value input and press Enter",
      async () => {
        await workspacePage.rightSidebar.design.fill.typeHexCode('FFCC00');
      },
    );

    await demoAccountFileTest.step(
      'Create a rectangle outside the board',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(500, 200);
        await layersPanel.checkLayerRowIsVisible('Rectangle');
      },
    );

    await demoAccountFileTest.step(
      `Right-click on the '${board}' layer in the Layers panel`,
      async () => {
        await layersPanel.openLayerContextMenu(board);
        await contextMenu.checkItemsAreVisible(['Set as thumbnail']);
      },
    );

    await demoAccountFileTest.step(
      "Click on the 'Set as thumbnail' option",
      async () => {
        await contextMenu.clickItem('Set as thumbnail');
        await canvas.checkBoardThumbnailIconIsVisible(board);
        await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
      },
    );

    await demoAccountFileTest.step(
      'Click on the Penpot logo at the top left of the workspace',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-board-only.png',
        );
      },
    );

    await demoAccountFileTest.step('Double-click on the file card', async () => {
      await dashboardPage.openFile();
      await mainPage.isMainPageLoaded();
    });

    await demoAccountFileTest.step(
      `Right-click on the '${board}' layer in the Layers panel`,
      async () => {
        await layersPanel.openLayerContextMenu(board);
        await contextMenu.checkItemsAreVisible(['Remove thumbnail']);
      },
    );

    await demoAccountFileTest.step(
      "Click on the 'Remove thumbnail' option",
      async () => {
        await contextMenu.clickItem('Remove thumbnail');
        await canvas.checkBoardThumbnailIconIsVisible(board, false);
        await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
      },
    );

    await demoAccountFileTest.step(
      'Click on the Penpot logo at the top left of the workspace',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-whole-page.png',
        );
      },
    );

    await demoAccountFileTest.step('Double-click on the file card', async () => {
      await dashboardPage.openFile();
      await mainPage.isMainPageLoaded();
    });

    await demoAccountFileTest.step(
      `Select the '${board}' layer in the Layers panel`,
      async () => {
        await layersPanel.selectLayer(board);
      },
    );

    await demoAccountFileTest.step('Press Shift+T', async () => {
      await canvas.pressToggleBoardThumbnailShortcut();
      await canvas.checkBoardThumbnailIconIsVisible(board);
      await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
    });

    await demoAccountFileTest.step(
      'Click on the Penpot logo at the top left of the workspace',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-board-only.png',
        );
      },
    );

    await demoAccountFileTest.step('Double-click on the file card', async () => {
      await dashboardPage.openFile();
      await mainPage.isMainPageLoaded();
    });

    await demoAccountFileTest.step(
      `Select the '${board}' layer in the Layers panel`,
      async () => {
        await layersPanel.selectLayer(board);
      },
    );

    await demoAccountFileTest.step('Press Shift+T', async () => {
      await canvas.pressToggleBoardThumbnailShortcut();
      await canvas.checkBoardThumbnailIconIsVisible(board, false);
      await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
    });

    await demoAccountFileTest.step(
      'Click on the Penpot logo at the top left of the workspace',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-whole-page.png',
        );
      },
    );
  },
);
