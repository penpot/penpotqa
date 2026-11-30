import { DashboardPage } from '@pages/dashboard/dashboard-page';
import { FilesGridComponent } from '@pages/dashboard/files-grid-component';
import { MainPage } from '@pages/workspace/main-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

const fileName = 'New File 1';

let dashboardPage: DashboardPage;
let filesGrid: FilesGridComponent;
let mainPage: MainPage;
let workspacePage: WorkspacePage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  dashboardPage = new DashboardPage(page);
  filesGrid = new FilesGridComponent(page);
  mainPage = new MainPage(page);
  workspacePage = new WorkspacePage(page);
});

demoAccountFileTest(
  qase([4152], 'Update the file thumbnail on the dashboard after editing the file'),
  async () => {
    const fill = workspacePage.rightSidebar.design.fill;
    let thumbnailSource: string | null = null;

    await demoAccountFileTest.step(
      'Create a red rectangle and an ellipse',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(200, 200);
        await fill.typeHexCode('FF0000');
        await mainPage.createDefaultEllipseByCoordinates(400, 200);
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Go back to the dashboard and check the thumbnail shows both shapes',
      async () => {
        await mainPage.clickPencilBoxButton();
        await filesGrid.checkFileThumbnailIsUpdated(fileName, thumbnailSource);
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-red-rectangle-ellipse.png',
        );
        thumbnailSource = await filesGrid.getFileThumbnailSource(fileName);
      },
    );

    await demoAccountFileTest.step(
      'Change the rectangle fill to green',
      async () => {
        await dashboardPage.openFile();
        await mainPage.isMainPageLoaded();
        await workspacePage.leftSidebar.layers.selectLayer('Rectangle');
        await fill.typeHexCode('00AA00');
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Go back to the dashboard and check the thumbnail shows the green rectangle',
      async () => {
        await mainPage.clickPencilBoxButton();
        await filesGrid.checkFileThumbnailIsUpdated(fileName, thumbnailSource);
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-green-rectangle-ellipse.png',
        );
      },
    );

    await demoAccountFileTest.step(
      'Reload the dashboard and check the thumbnail is kept',
      async () => {
        await dashboardPage.reloadPage();
        await expect(filesGrid.getFileThumbnail(fileName)).toHaveScreenshot(
          'file-thumbnail-green-rectangle-ellipse.png',
        );
      },
    );
  },
);
