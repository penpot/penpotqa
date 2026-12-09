import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect, type FileChooser } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let workspacePage: WorkspacePage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  workspacePage = new WorkspacePage(page);
});

demoAccountFileTest(
  qase(
    [2286],
    'Import rotated Exif JPEG images from toolbar and from shortcut (Shift+K)',
  ),
  async () => {
    let fileExplorer: FileChooser;

    await demoAccountFileTest.step('Click Image icon in the toolbar', async () => {
      fileExplorer = await workspacePage.toolbar.openImageFileExplorer();
    });

    await demoAccountFileTest.step(
      'Select the 1st attached jpeg image, from the file explorer',
      async () => {
        await fileExplorer.setFiles('images/exif_top_right.jpg');
        await workspacePage.leftSidebar.layers.checkLayerWithNameIsSelected(
          'exif_top_right',
        );
        // This Exif orientation doesn't swap width and height: the file's own size
        await workspacePage.rightSidebar.designTab.measures.checkSizeWidth('1800');
        await workspacePage.rightSidebar.designTab.measures.checkSizeHeight('1200');
      },
    );

    await demoAccountFileTest.step('Press Shift+K combination', async () => {
      fileExplorer = await workspacePage.toolbar.openImageFileExplorerWithShortcut();
    });

    await demoAccountFileTest.step(
      'Select the 2nd attached jpeg image, from the file explorer',
      async () => {
        await fileExplorer.setFiles('images/exif_top_left.jpg');
        await workspacePage.leftSidebar.layers.checkLayerWithNameIsSelected(
          'exif_top_left',
        );
        // This Exif orientation doesn't swap width and height: the file's own size
        await workspacePage.rightSidebar.designTab.measures.checkSizeWidth('1800');
        await workspacePage.rightSidebar.designTab.measures.checkSizeHeight('1200');
      },
    );
  },
);

demoAccountFileTest(
  qase(
    [1268],
    'Import an image by dragging it from the file browser onto the canvas',
  ),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Drag the image file from the file browser and drop it onto the canvas',
      async () => {
        await workspacePage.canvas.dropImageFile('images/sample.jpeg', {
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
      await workspacePage.leftSidebar.layers.checkLayerWithNameIsSelected('sample');
    });

    await demoAccountFileTest.step('Check the Design tab', async () => {
      await workspacePage.rightSidebar.designTab.measures.checkSizeWidth('640');
      await workspacePage.rightSidebar.designTab.measures.checkSizeHeight('426');
    });
  },
);
