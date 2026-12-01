import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

const fileName = 'New File 1';

let designPanelPage: DesignPanelPage;
let workspacePage: WorkspacePage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  designPanelPage = new DesignPanelPage(page);
  workspacePage = new WorkspacePage(page);
});

demoAccountFileTest(
  qase([4152], 'Update the file thumbnail on the dashboard after editing the file'),
  async ({ mainPage, dashboardPage }) => {
    const { layers } = workspacePage.leftSidebar;
    const { filesGrid } = dashboardPage;
    let thumbnailSource: string | null = null;

    await demoAccountFileTest.step('Create a rectangle', async () => {
      await mainPage.createDefaultRectangleByCoordinates(200, 200);
      await layers.checkLayerRowIsVisible('Rectangle');
    });

    await demoAccountFileTest.step(
      "In the Design tab → Fill section, type 'FF0000' in the colour value input and press Enter",
      async () => {
        await designPanelPage.typeFillHexCode('FF0000');
        await designPanelPage.isFillHexCodeSet('#ff0000'); // shown in lowercase
      },
    );

    await demoAccountFileTest.step('Create an ellipse', async () => {
      await mainPage.createDefaultEllipseByCoordinates(400, 200);
      await layers.checkLayerRowIsVisible('Ellipse');
      await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
    });

    await demoAccountFileTest.step(
      'Click on the Penpot logo: the thumbnail shows the red rectangle and the ellipse',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-red-rectangle-ellipse.png',
        );
      },
    );

    await demoAccountFileTest.step('Double-click on the file card', async () => {
      await dashboardPage.openFile();
      await mainPage.isMainPageLoaded();
    });

    await demoAccountFileTest.step(
      "Select the 'Rectangle' layer in the Layers panel",
      async () => {
        await layers.selectLayer('Rectangle');
      },
    );

    await demoAccountFileTest.step(
      "In the Design tab → Fill section, type '00AA00' in the colour value input and press Enter",
      async () => {
        await designPanelPage.typeFillHexCode('00AA00');
        await designPanelPage.isFillHexCodeSet('#00aa00'); // shown in lowercase
        await mainPage.waitForChangeIsSaved(); // needed: the next step leaves the file
      },
    );

    await demoAccountFileTest.step(
      'Click on the Penpot logo: the thumbnail shows the green rectangle and the ellipse',
      async () => {
        await mainPage.clickPencilBoxButton();
        thumbnailSource = await filesGrid.waitForNewFileThumbnail(
          fileName,
          thumbnailSource,
        );
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-green-rectangle-ellipse.png',
        );
      },
    );

    await demoAccountFileTest.step('Reload the page (F5)', async () => {
      await dashboardPage.reloadPage();
      await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
        'file-thumbnail-green-rectangle-ellipse.png',
      );
    });
  },
);
