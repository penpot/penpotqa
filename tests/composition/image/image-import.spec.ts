import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import type { FileChooser } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;
let workspacePage: WorkspacePage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  workspacePage = new WorkspacePage(page);
});

/**
 * Checks that the image was imported unrotated and selected. The Exif
 * orientations of these images don't swap width and height, so the size is the
 * file's own size (1800x1200).
 */
async function checkImageImportedUnrotated(name: string) {
  await layersPanelPage.isLayerWithNameSelected(name);
  await designPanelPage.checkSizeWidth('1800');
  await designPanelPage.checkSizeHeight('1200');
}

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
        await checkImageImportedUnrotated('exif_top_right');
      },
    );

    await demoAccountFileTest.step('Press Shift+K combination', async () => {
      fileExplorer = await workspacePage.toolbar.openImageFileExplorerWithShortcut();
    });

    await demoAccountFileTest.step(
      'Select the 2nd attached jpeg image, from the file explorer',
      async () => {
        await fileExplorer.setFiles('images/exif_top_left.jpg');
        await checkImageImportedUnrotated('exif_top_left');
      },
    );
  },
);
