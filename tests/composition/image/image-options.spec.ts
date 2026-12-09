import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import type { LayersPanelComponent } from '@pages/workspace/left-sidebar/layers-panel-component';
import type { MainPage } from '@pages/workspace/main-page';
import type { CanvasPoint } from '@pages/workspace/viewport/viewport-component';
import type { WorkspacePage } from '@pages/workspace/workspace-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

// Imported images land centred on the canvas, so its corners are free
const freeCanvasPoints: CanvasPoint[] = [
  { x: 150, y: 150 },
  { x: 150, y: 800 },
  { x: 1100, y: 150 },
];

let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  layersPanelPage = new LayersPanelPage(page);
});

/** Imports an image from the images/ folder and checks its layer is in the Layers panel. */
async function importImage(
  mainPage: MainPage,
  layers: LayersPanelComponent,
  file: string,
) {
  await mainPage.uploadImage(`images/${file}`);
  // The layer is named after the file without its extension: 'images.png' → 'images'
  await layers.checkLayerRowIsVisible(file.replace(/\.\w+$/, ''));
}

/** Right-clicks a free point of the canvas and pastes from the context menu. */
async function pasteFromCanvasContextMenu(
  workspacePage: WorkspacePage,
  point: CanvasPoint,
) {
  await workspacePage.canvas.openContextMenuAt(point.x, point.y);
  await workspacePage.contextMenu.clickItem('Paste');
}

demoAccountFileTest(
  qase([466], 'Copy and Paste image'),
  async ({ mainPage, workspacePage, layers, canvas }) => {
    const image = 'images';

    await demoAccountFileTest.step('Import image from desktop', async () => {
      await importImage(mainPage, layers, `${image}.png`);
    });

    await demoAccountFileTest.step(
      'Click RMB on the image in the list (Layers panel on the left) - click "Copy" menu item',
      async () => {
        await layers.openLayerContextMenu(image);
        // The copy itself can't be read; the paste in the next step proves it
        await workspacePage.contextMenu.clickItem('Copy');
      },
    );

    await demoAccountFileTest.step(
      'Click RMB on the free canvas - click "Paste" menu item',
      async () => {
        await pasteFromCanvasContextMenu(workspacePage, freeCanvasPoints[0]);
        await layersPanelPage.isVisibleLayersCount(2);
      },
    );

    await demoAccountFileTest.step(
      'Select 1st image and press CTRL+C on keyboard',
      async () => {
        await layers.selectLayer(image);
        await mainPage.pressCopyShortcut();
      },
    );

    await demoAccountFileTest.step(
      'Hover mouse to free canvas and press CTRL+V on keyboard',
      async () => {
        await canvas.hover(freeCanvasPoints[1]);
        await mainPage.pressPasteShortcut();
        await layersPanelPage.isVisibleLayersCount(3);
      },
    );
  },
);

demoAccountFileTest(
  qase([481], 'Cut image (From rightclick and Shortcut Ctrl+X)'),
  async ({ mainPage, workspacePage, layers, canvas }) => {
    const [first, second, third] = ['images', 'mini_sample', 'mini_sample2'];

    // Imported images land on top of each other in the canvas' center, so the 1st
    // image is imported last: it stays on top and selected, ready to right-click.
    await demoAccountFileTest.step('Import image from desktop', async () => {
      await importImage(mainPage, layers, `${third}.jpg`);
    });

    await demoAccountFileTest.step('Import image from desktop', async () => {
      await importImage(mainPage, layers, `${second}.jpg`);
    });

    await demoAccountFileTest.step('Import image from desktop', async () => {
      await importImage(mainPage, layers, `${first}.png`);
      await layersPanelPage.isVisibleLayersCount(3);
    });

    await demoAccountFileTest.step(
      'Click RMB on the 1st image on the canvas - click "Cut" menu item',
      async () => {
        await mainPage.rightClickOnElement();
        await workspacePage.contextMenu.clickItem('Cut');
        await layers.checkLayerRowIsVisible(first, false);
      },
    );

    await demoAccountFileTest.step(
      'Click RMB on the free canvas - click "Paste" menu item',
      async () => {
        await pasteFromCanvasContextMenu(workspacePage, freeCanvasPoints[0]);
        await layers.checkLayerRowIsVisible(first);
      },
    );

    await demoAccountFileTest.step(
      'Click RMB on the 2nd image in the list (Layers panel on the left) - click "Cut" menu item',
      async () => {
        await layers.openLayerContextMenu(second);
        await workspacePage.contextMenu.clickItem('Cut');
        await layers.checkLayerRowIsVisible(second, false);
      },
    );

    await demoAccountFileTest.step(
      'Click RMB on the free canvas - click "Paste" menu item',
      async () => {
        await pasteFromCanvasContextMenu(workspacePage, freeCanvasPoints[1]);
        await layers.checkLayerRowIsVisible(second);
      },
    );

    await demoAccountFileTest.step(
      'Select 3rd image and press CTRL+X on keyboard',
      async () => {
        await layers.selectLayer(third);
        await mainPage.pressCutShortcut();
        await layers.checkLayerRowIsVisible(third, false);
      },
    );

    await demoAccountFileTest.step(
      'Hover mouse to free canvas and press CTRL+V on keyboard',
      async () => {
        await canvas.hover(freeCanvasPoints[2]);
        await mainPage.pressPasteShortcut();
        await layers.checkLayerRowIsVisible(third);
        await layersPanelPage.isVisibleLayersCount(3);
      },
    );
  },
);

demoAccountFileTest(
  qase([468], 'Click "Focus on" image from shortcut (F)'),
  async ({ mainPage, layers }) => {
    const [first, second] = ['images', 'sample'];

    await demoAccountFileTest.step('Import 2 images from desktop', async () => {
      await importImage(mainPage, layers, `${first}.png`);
      await importImage(mainPage, layers, `${second}.jpeg`);
    });

    await demoAccountFileTest.step('Select the first image', async () => {
      await layers.selectLayer(first);
    });

    await demoAccountFileTest.step('Press F keyboard button', async () => {
      await mainPage.focusLayerViaShortcut();
      await layersPanelPage.isFocusModeOn();
      await layers.checkLayerRowIsVisible(second, false);
    });

    await demoAccountFileTest.step(
      'Click "FOCUS MODE" tag on the Layers panel',
      async () => {
        await layersPanelPage.clickOnFocusModeLabel();
        await layersPanelPage.isFocusModeOff();
        await layers.checkLayerRowIsVisible(first);
        await layers.checkLayerRowIsVisible(second);
      },
    );
  },
);
