import { demoAccountApiFixture, demoAccountFileTest } from 'fixtures';
import { expect } from '@playwright/test';
import { DashboardPage } from '@pages/dashboard/dashboard-page';
import { TeamPage } from '@pages/dashboard/team-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { AssetsPanelPage } from '@pages/workspace/assets-panel-page';
import { ColorPalettePage } from '@pages/workspace/color-palette-page';
import { qase } from 'playwright-qase-reporter/playwright';
import { createTeamName } from 'helpers/teams/create-team-name';

// File in a fresh team rather than the personal one, as these tests expect.
demoAccountFileTest.use({ inNewTeam: true });

let layersPanelPage: LayersPanelPage;
let designPanelPage: DesignPanelPage;
let colorPalettePage: ColorPalettePage;
let assetsPanelPage: AssetsPanelPage;

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ page }) => {
    layersPanelPage = new LayersPanelPage(page);
    designPanelPage = new DesignPanelPage(page);
    colorPalettePage = new ColorPalettePage(page);
    assetsPanelPage = new AssetsPanelPage(page);
  });

  demoAccountFileTest(
    qase(
      [1351],
      'Check actual library view after adding / updating / removing assets',
    ),
    async ({ mainPage, dashboardPage }) => {
      await mainPage.createDefaultTextLayer();
      await mainPage.createComponentViaRightClick();
      await mainPage.waitForChangeIsSaved();
      await mainPage.clickPencilBoxButton();
      await dashboardPage.hideLibrariesAndTemplatesCarrousel();
      await dashboardPage.addFileAsSharedLibraryViaOptionsIcon();
      await dashboardPage.isSharedLibraryIconDisplayed();
      await dashboardPage.openSidebarItem('Libraries');
      await dashboardPage.isFilePresentWithName('New File 1');
      await expect(dashboardPage.dashboardLibraryItem).toHaveScreenshot(
        'library-text-component-added.png',
      );

      await dashboardPage.openSidebarItem('Projects');
      await dashboardPage.isHeaderDisplayed('Projects');
      await dashboardPage.openFileWithName('New File 1');
      await layersPanelPage.clickMainComponentOnLayersTab();
      await layersPanelPage.selectMainComponentChildLayer();
      await designPanelPage.clickFillColorIcon();
      await colorPalettePage.setHex('#FD1C37');
      await layersPanelPage.clickMainComponentOnLayersTab();
      await mainPage.waitForChangeIsSaved();
      await mainPage.clickPencilBoxButton();
      await dashboardPage.openSidebarItem('Libraries');
      await dashboardPage.isFilePresentWithName('New File 1');
      await expect(dashboardPage.dashboardLibraryItem).toHaveScreenshot(
        'library-text-component-changed-color.png',
      );

      await dashboardPage.openSidebarItem('Projects');
      await dashboardPage.isHeaderDisplayed('Projects');
      await dashboardPage.openFileWithName('New File 1');
      await layersPanelPage.clickMainComponentOnLayersTab();
      await layersPanelPage.deleteMainComponentViaRightClick();
      await mainPage.waitForChangeIsSaved();
      await mainPage.clickPencilBoxButton();
      await dashboardPage.openSidebarItem('Libraries');
      await dashboardPage.isFilePresentWithName('New File 1');
      await expect(dashboardPage.dashboardLibraryItem).toHaveScreenshot(
        'library-text-component-deleted.png',
      );
    },
  );

  demoAccountFileTest(
    qase(
      [1476],
      'Check view for library with one type of assets (components / colors / typographies)',
    ),
    async ({ mainPage, dashboardPage }) => {
      await demoAccountFileTest.step(
        'Add a component, a color and a typography to the file',
        async () => {
          await mainPage.createDefaultRectangleByCoordinates(200, 300);
          await mainPage.createComponentViaRightClick();
          await assetsPanelPage.clickAssetsTab();
          await assetsPanelPage.clickAddFileLibraryColorButton();
          await colorPalettePage.setHex('#7D8CB7');
          await colorPalettePage.clickSaveColorStyleButton();
          await mainPage.clickViewportTwice();
          await assetsPanelPage.clickAddFileLibraryTypographyButton();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        'Share the file as a library and check its card on the Libraries page',
        async () => {
          await mainPage.clickPencilBoxButton();
          await dashboardPage.hideLibrariesAndTemplatesCarrousel();
          await dashboardPage.addFileAsSharedLibraryViaOptionsIcon();
          await dashboardPage.isSharedLibraryIconDisplayed();
          await dashboardPage.openSidebarItem('Libraries');
          await dashboardPage.isFilePresentWithName('New File 1');
          await dashboardPage.filesGrid.checkLibraryCardAssets('New File 1', {
            components: ['Rectangle'],
            colors: ['#7d8cb7'],
            typographies: ['Source Sans Pro Regular'],
          });
        },
      );
    },
  );

  demoAccountFileTest.describe(() => {
    demoAccountFileTest.beforeEach(async ({ mainPage, dashboardPage }) => {
      await mainPage.clickPencilBoxButton();
      await dashboardPage.hideLibrariesAndTemplatesCarrousel();
      await dashboardPage.addFileAsSharedLibraryViaOptionsIcon();
      await dashboardPage.isSharedLibraryIconDisplayed();
      await dashboardPage.openSidebarItem('Libraries');
      await dashboardPage.isFilePresentWithName('New File 1');
    });

    demoAccountFileTest(
      qase([1057], 'Rename file from Libraries tab'),
      async ({ dashboardPage }) => {
        await dashboardPage.renameFile('New File 1', 'Renamed Test File');
        await dashboardPage.isFilePresentWithName('Renamed Test File');
      },
    );

    demoAccountFileTest(
      qase([1058], 'Duplicate file from Libraries tab'),
      async ({ dashboardPage }) => {
        await dashboardPage.duplicateFileViaRightclick();
        await dashboardPage.openSidebarItem('Projects');
        await dashboardPage.checkNumberOfFiles('2 files');
      },
    );
  });
});

demoAccountApiFixture(
  qase(
    [1088],
    'Check view for Penpot libraries (imported from Libraries & Templates carousel)',
  ),
  async ({ page }) => {
    const teamName = createTeamName();
    const teamPage = new TeamPage(page);
    const dashboardPage = new DashboardPage(page);
    const libraryAndTemplateName1 = 'Wireframe library';
    const libraryImportedName = 'Wireframing kit v1.1';

    await demoAccountApiFixture.step('Create team', async () => {
      await teamPage.createTeam(teamName);
      await dashboardPage.isHeaderDisplayed('Projects');
    });

    await demoAccountApiFixture.step(
      'Import library from Libraries & Templates',
      async () => {
        await dashboardPage.showLibrariesAndTemplatesCarrousel();
        await dashboardPage.downloadFromLibrariesAndTemplates(
          libraryAndTemplateName1,
        );
      },
    );

    await demoAccountApiFixture.step(
      'Check library imported in Drafts page',
      async () => {
        await dashboardPage.openSidebarItem('Drafts');
        await dashboardPage.isFilePresentWithName(libraryImportedName);
        await dashboardPage.isSharedLibraryIconDisplayed();
      },
    );

    await demoAccountApiFixture.step(
      'Check library imported in Libraries page',
      async () => {
        await dashboardPage.openSidebarItem('Libraries');
        await dashboardPage.isFilePresentWithName(libraryImportedName);
      },
    );
  },
);
