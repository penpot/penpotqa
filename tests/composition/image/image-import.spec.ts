import { expect, type FileChooser } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

demoAccountFileTest(
  qase(
    [2286],
    'Import rotated Exif JPEG images from toolbar and from shortcut (Shift+K)',
  ),
  async ({ layersTab, toolbar, designTab }) => {
    let fileExplorer: FileChooser;

    await demoAccountFileTest.step('Click Image icon in the toolbar', async () => {
      fileExplorer = await toolbar.openImageFileExplorer();
    });

    await demoAccountFileTest.step(
      'Select the 1st attached jpeg image, from the file explorer',
      async () => {
        await fileExplorer.setFiles('images/exif_top_right.jpg');
        await layersTab.checkLayerWithNameIsSelected('exif_top_right');
        // This Exif orientation doesn't swap width and height: the file's own size
        await designTab.measures.checkSizeWidth('1800');
        await designTab.measures.checkSizeHeight('1200');
      },
    );

    await demoAccountFileTest.step('Press Shift+K combination', async () => {
      fileExplorer = await toolbar.openImageFileExplorerWithShortcut();
    });

    await demoAccountFileTest.step(
      'Select the 2nd attached jpeg image, from the file explorer',
      async () => {
        await fileExplorer.setFiles('images/exif_top_left.jpg');
        await layersTab.checkLayerWithNameIsSelected('exif_top_left');
        // This Exif orientation doesn't swap width and height: the file's own size
        await designTab.measures.checkSizeWidth('1800');
        await designTab.measures.checkSizeHeight('1200');
      },
    );
  },
);

demoAccountFileTest(
  qase(
    [1268],
    'Import an image by dragging it from the file browser onto the canvas',
  ),
  async ({ mainPage, layersTab, canvas, designTab }) => {
    await demoAccountFileTest.step(
      'Drag the image file from the file browser and drop it onto the canvas',
      async () => {
        await canvas.dropImageFile('images/sample.jpeg', {
          x: 300,
          y: 300,
        });
        await mainPage.waitForResizeHandlerVisible();
        await mainPage.movePointerToViewportBottomRight();
        await expect(mainPage.viewport).toHaveScreenshot('image-dropped.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );

    await demoAccountFileTest.step('Check the Layers panel', async () => {
      await layersTab.checkLayerWithNameIsSelected('sample');
    });

    await demoAccountFileTest.step('Check the Design tab', async () => {
      await designTab.measures.checkSizeWidth('640');
      await designTab.measures.checkSizeHeight('426');
    });
  },
);
