import { UiTheme } from '@pages/your-account/settings-section-component';
import { expect } from '@playwright/test';
import { settingsTest } from '@tests/profile-menu/your-account/your-account-fixture';
import { qase } from 'playwright-qase-reporter/playwright';

settingsTest(
  qase(
    [1677, 2260],
    'Check the Projects page with the Light UI theme and change it to "System theme"',
  ),
  async ({ yourAccountPage, dashboardPage, mainPage, teamPage, workspacePage }) => {
    settingsTest.slow();
    const { settings } = yourAccountPage;

    await settingsTest.step(
      '(1677) Check the Projects page with the Light UI theme',
      async () => {
        await settingsTest.step(
          'Setup: create a new file in Drafts with a rectangle',
          async () => {
            await yourAccountPage.backToDashboard();
            await dashboardPage.hideLibrariesAndTemplatesCarrousel();
            await dashboardPage.createFileViaPlaceholder();
            await mainPage.isMainPageLoaded();
            await mainPage.createDefaultRectangleByCoordinates(200, 200);
            await workspacePage.leftSidebar.layersTab.checkLayerRowIsVisible(
              'Rectangle',
            );
            await mainPage.backToDashboardFromFileEditor('Personal Projects');
          },
        );

        await settingsTest.step('Open Your account > Settings', async () => {
          await yourAccountPage.goto('Settings');
        });

        await settingsTest.step(
          "Select 'Penpot Light' in the UI theme dropdown and click on the 'Update settings' button",
          async () => {
            await settings.selectUiTheme(UiTheme.Light);
          },
        );

        await settingsTest.step(
          "Click on the 'Dashboard' button: the Projects page shows the light theme and the file thumbnail",
          async () => {
            await yourAccountPage.backToDashboard();
            await dashboardPage.filesGrid.waitForNewFileThumbnail(
              'New File 1',
              null,
            );
            await expect(dashboardPage.dashboardSection).toHaveScreenshot(
              'dashboard-image.png',
              {
                mask: [
                  yourAccountPage.profileMenu.menuButton,
                  teamPage.teamCurrentNameDiv,
                  dashboardPage.relativeDates,
                ],
              },
            );
          },
        );
      },
    );

    await settingsTest.step('(2260) Change UI theme to "System theme"', async () => {
      await settingsTest.step('Open Your account > Settings', async () => {
        await yourAccountPage.goto('Settings');
      });

      await settingsTest.step(
        'Select "System theme" with a dark system setting: the UI is dark',
        async () => {
          await yourAccountPage.emulateSystemColorScheme('dark');
          await settings.selectUiTheme(UiTheme.System);
          await yourAccountPage.checkAppliedTheme('dark');
        },
      );

      await settingsTest.step(
        'Change the system setting to light: the UI turns light',
        async () => {
          await yourAccountPage.emulateSystemColorScheme('light');
          await yourAccountPage.checkAppliedTheme('light');
        },
      );
    });
  },
);
