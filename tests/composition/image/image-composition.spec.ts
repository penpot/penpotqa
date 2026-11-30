import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { LayersPanelComponent } from '@pages/workspace/left-sidebar/layers-panel-component';
import type { MainPage } from '@pages/workspace/main-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

const imageName = 'sample';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;
let layers: LayersPanelComponent;

demoAccountFileTest.beforeEach(async ({ page, mainPage }) => {
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  layers = new WorkspacePage(page).leftSidebar.layers;

  await demoAccountFileTest.step('Import image from desktop', async () => {
    await mainPage.uploadImage(`images/${imageName}.jpeg`);
    await layersPanelPage.isLayerNameDisplayed(imageName);
  });

  await demoAccountFileTest.step('Select image', async () => {
    await layers.selectLayer(imageName);
    await layersPanelPage.isLayerWithNameSelected(imageName);
    await mainPage.waitForResizeHandlerVisible();
  });
});

/** Checks the viewport against a snapshot, with the dynamic parts masked. */
async function checkViewportSnapshot(mainPage: MainPage, snapshot: string) {
  await expect(
    mainPage.viewport,
    `Viewport should match ${snapshot}`,
  ).toHaveScreenshot(snapshot, { mask: mainPage.maskViewport() });
}

demoAccountFileTest(
  qase([1270], 'Change rotation (Design page in the right)'),
  async ({ mainPage }) => {
    // 360 is shown as 359 in the Rotation field
    const rotations = [
      { entered: '90', shown: '90', snapshot: 'image-rotated-90.png' },
      { entered: '120', shown: '120', snapshot: 'image-rotated-120.png' },
      { entered: '45', shown: '45', snapshot: 'image-rotated-45.png' },
      { entered: '360', shown: '359', snapshot: 'image-rotated-359.png' },
    ];

    for (const { entered, shown, snapshot } of rotations) {
      await demoAccountFileTest.step(
        `Enter ${entered} to "Rotation dg" on Design panel`,
        async () => {
          await designPanelPage.changeRotationForLayer(entered);
          await designPanelPage.checkRotationForLayer(shown);
          await checkViewportSnapshot(mainPage, snapshot);
        },
      );
    }
  },
);

demoAccountFileTest(
  qase(
    [474],
    'Flip Vertical and Flip Horizontal image (From right click and Shortcut Shift +V Shift + H)',
  ),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Click RMB - click "Flip vertical" menu item',
      async () => {
        await mainPage.flipVerticalViaRightClick();
        await checkViewportSnapshot(mainPage, 'image-flipped-vertical.png');
      },
    );

    await demoAccountFileTest.step(
      'Click RMB - click "Flip horizontal" menu item',
      async () => {
        await mainPage.flipHorizontalViaRightClick();
        await checkViewportSnapshot(
          mainPage,
          'image-flipped-vertical-horizontal.png',
        );
      },
    );

    await demoAccountFileTest.step('Press SHIFT+V keyboard buttons', async () => {
      await mainPage.flipVerticalViaShortcut();
      await checkViewportSnapshot(mainPage, 'image-flipped-horizontal.png');
    });

    await demoAccountFileTest.step('Press SHIFT+H keyboard buttons', async () => {
      await mainPage.flipHorizontalViaShortcut();
      await checkViewportSnapshot(mainPage, 'image-non-flipped-jpeg.png');
    });
  },
);
