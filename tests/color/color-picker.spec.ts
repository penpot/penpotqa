import { demoAccountFileTest } from 'fixtures';
import { ColorPalettePage } from '@pages/workspace/color-palette-page';
import { expect } from '@playwright/test';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { AssetsPanelPage } from '@pages/workspace/assets-panel-page';
import { qase } from 'playwright-qase-reporter/playwright';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { type CanvasPoint } from '@pages/workspace/viewport/viewport-component';
import { WorkspacePage } from '@pages/workspace/workspace-page';

let colorPalettePage: ColorPalettePage;
let designPanelPage: DesignPanelPage;
let assetsPanelPage: AssetsPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  assetsPanelPage = new AssetsPanelPage(page);
  designPanelPage = new DesignPanelPage(page);
  colorPalettePage = new ColorPalettePage(page);
  layersPanelPage = new LayersPanelPage(page);
});

demoAccountFileTest.describe('Color Picker', () => {
  demoAccountFileTest(
    qase([1029], 'Open color picker from Stroke menu'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('Create default closed path', async () => {
        await mainPage.createDefaultClosedPath();
      });

      await demoAccountFileTest.step(
        'Open color picker from stroke menu and verify it is displayed',
        async () => {
          await designPanelPage.clickStrokeColorBullet();
          await colorPalettePage.isColorPalettePopUpOpened();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1030], 'Open color picker from Fill menu'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('Create board', async () => {
        await mainPage.clickCreateBoardButton();
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Open color picker from fill menu and verify it is displayed',
        async () => {
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.isColorPalettePopUpOpened();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1031], 'Open color picker from Canvas background menu'),
    async () => {
      await demoAccountFileTest.step(
        'Open color picker from canvas background menu',
        async () => {
          await designPanelPage.clickCanvasBackgroundColorIcon();
        },
      );

      await demoAccountFileTest.step(
        'Verify color picker is displayed',
        async () => {
          await colorPalettePage.isColorPalettePopUpOpened();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1033], 'Pick a color from shape, graphic and canvas'),
    async ({ page, mainPage }) => {
      const { canvas, colorPicker, leftSidebar } = new WorkspacePage(page);
      // Points of the canvas to pick from, and the color each one gives
      const targets: {
        name: string;
        point: CanvasPoint;
        hex: string;
        rgba: [number, number, number, number];
      }[] = [
        {
          name: 'rectangle',
          point: { x: 200, y: 200 },
          hex: '#b1b2b5',
          rgba: [177, 178, 181, 100],
        },
        // Flat dark area near the bottom-left corner of the imported image
        {
          name: 'image',
          point: { x: 510, y: 530 },
          hex: '#3d4752',
          rgba: [61, 71, 82, 100],
        },
        {
          name: 'canvas',
          point: { x: 600, y: 850 },
          hex: '#e8e9ea',
          rgba: [232, 233, 234, 100],
        },
      ];

      await demoAccountFileTest.step(
        'Create a rectangle, import an image and create a board',
        async () => {
          await mainPage.createDefaultRectangleByCoordinates(200, 200);
          await leftSidebar.layers.checkLayerOrder(['Rectangle']);
          // The imported image is placed in the middle of the canvas
          await mainPage.uploadImage('images/images.png');
          await mainPage.waitForChangeIsSaved();
          // Drawing before the image is in place loses the board tool's click
          await leftSidebar.layers.checkLayerOrder(['images', 'Rectangle']);
          await mainPage.createDefaultBoardByCoordinates(1000, 800);
          await leftSidebar.layers.checkLayerOrder(['Board', 'images', 'Rectangle']);
        },
      );

      await demoAccountFileTest.step('Select the board', async () => {
        await leftSidebar.layers.selectLayer('Board');
      });

      for (const [index, { name, point, hex, rgba }] of targets.entries()) {
        await demoAccountFileTest.step(
          'Press I: the color picker opens with the eyedropper active',
          async () => {
            await mainPage.pressKeyboardShortcut('I');
            await colorPicker.checkColorPickerIsVisible();
            await colorPicker.checkEyedropperIsActive();
            // Only the first time: reopened, it sometimes shows the last picked color
            if (index === 0) {
              await colorPicker.checkColorValues('#000000', [0, 0, 0, 100]);
            }
          },
        );

        await demoAccountFileTest.step(
          `Press and hold on the ${name}: its color is picked and applied to the board fill`,
          async () => {
            await canvas.pressMouseAt(point);
            await colorPicker.checkColorValues(hex, rgba);
            await designPanelPage.isFillHexCodeSet(hex);
          },
        );

        await demoAccountFileTest.step(
          `Release: the picker closes and the ${name} color stays in the board fill`,
          async () => {
            await canvas.releaseMouse();
            await colorPicker.checkColorPickerIsVisible(false);
            await mainPage.waitForChangeIsSaved();
            await designPanelPage.isFillHexCodeSet(hex);
          },
        );
      }
    },
  );

  demoAccountFileTest(qase(1035, 'Use Recent colors'), async ({ mainPage }) => {
    const color1 = '#FF0000';
    const color2 = '#B1B2B5';

    await demoAccountFileTest.step(
      'Create rectangle and set first fill color',
      async () => {
        await mainPage.clickCreateRectangleButton();
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.clickFillColorIcon();
        await colorPalettePage.setHex(color1);
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      `Set second fill color to ${color2}`,
      async () => {
        await designPanelPage.clickFillColorIcon();
        await colorPalettePage.setHex(color2);
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      `Apply recent color and verify board appearance`,
      async () => {
        await designPanelPage.clickFillColorIcon();
        await colorPalettePage.clickColorBullet(color1);
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await expect(
          mainPage.viewport,
          'Board should display the recent color applied',
        ).toHaveScreenshot('board-recent-color.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );
  });

  demoAccountFileTest(
    qase(1036, 'Use colors from File library'),
    async ({ mainPage }) => {
      const color = '#ffff00';

      await demoAccountFileTest.step('Add color to file library', async () => {
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.clickAddFileLibraryColorButton();
        await colorPalettePage.setHex(color);
        await colorPalettePage.clickSaveColorStyleButton();
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Apply file library color to board',
        async () => {
          await mainPage.createDefaultBoardByCoordinates(200, 300);
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.selectFileLibraryOption();
          await colorPalettePage.clickColorBullet(color);
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Verify board displays file library color',
        async () => {
          await expect(
            mainPage.viewport,
            'Rectangle should display the file library color',
          ).toHaveScreenshot('rectangle-file-library-color.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1054], 'Open color picker from add or edit color in assets'),
    async () => {
      await demoAccountFileTest.step(
        'Open color picker from assets panel',
        async () => {
          await assetsPanelPage.clickAssetsTab();
          await assetsPanelPage.clickAddFileLibraryColorButton();
        },
      );

      await demoAccountFileTest.step(
        'Verify color picker is displayed',
        async () => {
          await colorPalettePage.isColorPalettePopUpOpened();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1996], 'Delete linear gradient stop (from color picker stops list)'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create board and open gradient color picker',
        async () => {
          await mainPage.clickCreateBoardButton();
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.isColorPalettePopUpOpened();
          await colorPalettePage.selectColorGradient();
        },
      );

      await demoAccountFileTest.step('Add gradient stop', async () => {
        await colorPalettePage.colorPaletteAddStop();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Remove gradient stop and verify two stops remain',
        async () => {
          await colorPalettePage.colorPaletteRemoveStop(1);
          await colorPalettePage.checkGradientStops(2);
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [1997],
      "Delete linear gradient's stop (from gradient's line on the shape)",
    ),
    async ({ page, mainPage }) => {
      const { colorPicker, gradientOverlay, leftSidebar } = new WorkspacePage(page);

      await demoAccountFileTest.step(
        'Create a rectangle with a linear gradient fill and add a stop',
        async () => {
          await mainPage.createDefaultRectangleByCoordinates(300, 300);
          await designPanelPage.clickFillColorIcon();
          await colorPicker.selectFillType('Gradient');
          await mainPage.waitForChangeIsSaved();
          // The new stop goes in the middle, at 50% opacity, between 100% and 0%
          await colorPalettePage.colorPaletteAddStop();
          await mainPage.waitForChangeIsSaved();
          await colorPalettePage.checkGradientStops(3);
        },
      );

      await demoAccountFileTest.step(
        "Click the new stop on the gradient's line: it's selected",
        async () => {
          await gradientOverlay.clickStop(1);
          await colorPicker.checkGradientStopIsSelected(1);
        },
      );

      await demoAccountFileTest.step(
        'Press Delete: only the new stop is deleted',
        async () => {
          await mainPage.pressDeleteKeyboardButton();
          await mainPage.waitForChangeIsSaved();
          await colorPalettePage.checkGradientStops(2);
          await colorPicker.checkGradientStopOpacity(0, '100');
          await colorPicker.checkGradientStopOpacity(1, '0');
          await leftSidebar.layers.checkLayerRowIsVisible('Rectangle');
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2025, 2279],
      'Change fill from Gradient to Solid and back, and from Gradient to Image',
    ),
    async ({ page, mainPage }) => {
      const workspacePage = new WorkspacePage(page);
      const { colorPicker } = workspacePage;

      await demoAccountFileTest.step(
        'Create a rectangle with a linear gradient fill (PENPOT-1042)',
        async () => {
          await mainPage.createDefaultRectangleByCoordinates(300, 300);
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.isColorPalettePopUpOpened();
          await colorPalettePage.setHex('#304d6a');
          await mainPage.waitForChangeIsSaved();
          await colorPicker.selectFillType('Gradient');
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isGradientFillSetByIndex(0, 'Linear');
        },
      );

      await demoAccountFileTest.step(
        'Switch from Gradient to Solid: the fill is solid',
        async () => {
          await colorPicker.selectFillType('Solid');
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isFillHexCodeSet('#304d6a');
        },
      );

      await demoAccountFileTest.step(
        'Switch from Solid to Gradient: the fill is a gradient again',
        async () => {
          await colorPicker.selectFillType('Gradient');
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isGradientFillSetByIndex(0, 'Linear');
        },
      );

      await demoAccountFileTest.step(
        'Switch from Gradient to Image and upload an image: the fill is the image',
        async () => {
          await colorPicker.selectFillType('Image');
          await colorPicker.uploadImage('images/images.png');
          await mainPage.waitForChangeIsSaved();
          await workspacePage.rightSidebar.design.fill.checkImageFillIsVisible(
            'images.png',
          );
          // Deselect, so the picker and the handles aren't in the snapshot
          await mainPage.clickViewportTwice();
          await expect(mainPage.viewport).toHaveScreenshot(
            'rectangle-image-fill.png',
            {
              mask: mainPage.maskViewport(),
            },
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase([2010], "Reorder radial gradient's stop (from color picker's stops list)"),
    async ({ page, mainPage }) => {
      const { colorPicker } = new WorkspacePage(page);

      await demoAccountFileTest.step('Create a text and select it', async () => {
        await mainPage.createTextLayerByCoordinates(300, 300, 'Gradient text');
        await layersPanelPage.selectLayerByExactName('Gradient text');
      });

      await demoAccountFileTest.step(
        'Open the Fill color picker, pick a color and switch to a radial gradient',
        async () => {
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.isColorPalettePopUpOpened();
          await colorPalettePage.setHex('#304d6a');
          await mainPage.waitForChangeIsSaved();
          await colorPalettePage.selectColorGradient();
          await colorPalettePage.selectGradientType('Radial');
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.isGradientFillSetByIndex(0, 'Radial');
        },
      );

      await demoAccountFileTest.step(
        'Give the second stop another color, to tell the stops apart',
        async () => {
          await colorPicker.setGradientStopColor(1, 'ff0000');
          await mainPage.waitForChangeIsSaved();
          await colorPicker.checkGradientStopColors(['304d6a', 'ff0000']);
        },
      );

      await demoAccountFileTest.step(
        'Drag the second stop above the first one: the stops swap positions',
        async () => {
          await colorPicker.reorderGradientStop(1, 0);
          await mainPage.waitForChangeIsSaved();
          await colorPicker.checkGradientStopColors(['ff0000', '304d6a']);
        },
      );

      await demoAccountFileTest.step(
        'Change the opacity of the center stop from 100% to 50%',
        async () => {
          await colorPicker.setGradientStopOpacity(0, '50');
          await mainPage.waitForChangeIsSaved();
          await colorPicker.checkGradientStopOpacity(0, '50');
          await designPanelPage.isGradientFillSetByIndex(0, 'Radial');
          await mainPage.clickViewportTwice();
          await expect(mainPage.viewport).toHaveScreenshot(
            'text-radial-gradient-reordered-stops.png',
            { mask: mainPage.maskViewport() },
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase(2962, 'List view displays each color with visible swatch and visible name'),
    async ({ mainPage }) => {
      const color1 = '#ffff00';
      const color2 = '#cdc548';

      await demoAccountFileTest.step('Add two colors to file library', async () => {
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.clickAddFileLibraryColorButton();
        await colorPalettePage.setHex(color1);
        await colorPalettePage.clickSaveColorStyleButton();
        await mainPage.clickViewportOnce();
        await mainPage.waitForChangeIsSaved();
        await assetsPanelPage.clickAddFileLibraryColorButton();
        await colorPalettePage.setHex(color2);
        await colorPalettePage.clickSaveColorStyleButton();
        await mainPage.clickViewportOnce();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Create a rectangle, open color picker and switch to Recent colors',
        async () => {
          await layersPanelPage.openLayersTab();
          await mainPage.createDefaultRectangleByCoordinates(200, 300);
          await mainPage.waitForChangeIsSaved();
          await layersPanelPage.selectLayerByName('Rectangle');
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.selectRecentColorsOption();
          await colorPalettePage.areFileLibraryColorBulletsVisible([color1, color2]);
        },
      );

      await demoAccountFileTest.step(
        'Click on List View icon and assert colors are displayed as list showing each color as a row with swatch + name visible',
        async () => {
          await colorPalettePage.clickListViewButton();
          await colorPalettePage.areFileLibraryColorBulletsVisible([color1, color2]);
          await expect(colorPalettePage.colorsSection).toHaveScreenshot(
            'list-view-colors.png',
          );
        },
      );
    },
  );
});

demoAccountFileTest.describe('Palette', () => {
  demoAccountFileTest(
    qase([1045], 'Open Color palette from shortcut'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create board and add recent colors',
        async () => {
          await mainPage.clickCreateBoardButton();
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#FF0000');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#B1B2B5');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Open color palette via shortcut and verify it is displayed',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteDisplayed();
          await expect(
            mainPage.typographiesColorsBottomPanel,
            'Colors panel should be visible',
          ).toHaveScreenshot('colors-panel.png');
        },
      );

      await demoAccountFileTest.step(
        'Close color palette via shortcut and verify it is hidden',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteNotDisplayed();
        },
      );
    },
  );

  demoAccountFileTest(
    qase([1046, 1040], 'Open Color palette from toolbar. Type valid color code.'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create board and add recent colors',
        async () => {
          await mainPage.clickCreateBoardButton();
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#FF0000');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#B1B2B5');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Open color palette from sidebar and verify it is displayed',
        async () => {
          await mainPage.openCloseColorsPaletteFromSidebar();
          await mainPage.isColorsPaletteDisplayed();
          await expect(
            mainPage.typographiesColorsBottomPanel,
            'Colors panel should be visible',
          ).toHaveScreenshot('colors-panel.png');
        },
      );

      await demoAccountFileTest.step(
        'Close color palette from sidebar and verify it is hidden',
        async () => {
          await mainPage.openCloseColorsPaletteFromSidebar();
          await mainPage.isColorsPaletteNotDisplayed();
        },
      );

      await demoAccountFileTest.step('Create rectangle', async () => {
        await mainPage.clickCreateRectangleButton();
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Open color picker from fill section and type valid color code #FF0000',
        async () => {
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.isColorPalettePopUpOpened();
          await colorPalettePage.setHex('#FF0000');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Verify rectangle fill color changed to red',
        async () => {
          await designPanelPage.isFillHexCodeSet('#FF0000');
        },
      );
    },
  );

  demoAccountFileTest(
    qase(1048, 'Choose file library colors'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('Add two colors to file library', async () => {
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.clickAddFileLibraryColorButton();
        await colorPalettePage.setHex('#ffff00');
        await colorPalettePage.clickSaveColorStyleButton();
        await mainPage.clickViewportOnce();
        await mainPage.waitForChangeIsSaved();
        await assetsPanelPage.clickAddFileLibraryColorButton();
        await colorPalettePage.setHex('#cdc548');
        await colorPalettePage.clickSaveColorStyleButton();
        await mainPage.clickViewportOnce();
        await mainPage.waitForChangeIsSaved();
      });

      await demoAccountFileTest.step(
        'Open color palette and switch to file library',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteDisplayed();
          await colorPalettePage.openColorPaletteMenu();
          await colorPalettePage.isPaletteRecentColorsOptExist();
          await colorPalettePage.isPaletteFileLibraryOptExist();
          await colorPalettePage.selectColorPaletteMenuOption('File library');
        },
      );

      await demoAccountFileTest.step(
        'Verify file library colors are displayed in palette',
        async () => {
          await expect(
            mainPage.typographiesColorsBottomPanel,
            'File library colors should be visible in palette',
          ).toHaveScreenshot('colors-file-library.png');
        },
      );

      await demoAccountFileTest.step(
        'Close color palette and verify it is hidden',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteNotDisplayed();
        },
      );
    },
  );

  demoAccountFileTest(
    qase(1049, 'Click any layer and change Fill color from palette'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step(
        'Create rectangle and set fill colors',
        async () => {
          await mainPage.clickCreateRectangleButton();
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#FF0000');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
          await designPanelPage.clickFillColorIcon();
          await colorPalettePage.setHex('#B1B2B5');
          await mainPage.clickViewportTwice();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Verify rectangle displays color #B1B2B5',
        async () => {
          await expect(
            mainPage.viewport,
            'Rectangle should display color #B1B2B5',
          ).toHaveScreenshot('rectangle-color-B1B2B5.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );

      await demoAccountFileTest.step(
        'Open color palette and verify recent colors',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteDisplayed();
          await expect(
            mainPage.typographiesColorsBottomPanel,
            'Colors panel should be visible',
          ).toHaveScreenshot('colors-panel.png');
        },
      );

      await demoAccountFileTest.step(
        'Select color #FF0000 from palette and verify rectangle color changed',
        async () => {
          await colorPalettePage.selectColorBulletFromPalette('#FF0000');
          await expect(
            mainPage.viewport,
            'Rectangle should display color #FF0000 after selection',
          ).toHaveScreenshot('rectangle-color-FF0000.png', {
            mask: [mainPage.guides, mainPage.guidesFragment, mainPage.toolBarWindow],
          });
        },
      );

      await demoAccountFileTest.step(
        'Close color palette and verify it is hidden',
        async () => {
          await mainPage.pressColorsPaletteShortcut();
          await mainPage.isColorsPaletteNotDisplayed();
        },
      );
    },
  );
});
