import { UiTheme } from '@pages/your-account/settings-section-component';
import { expect } from '@playwright/test';
import { settingsTest } from '@tests/profile-menu/your-account/your-account-fixture';
import { qase } from 'playwright-qase-reporter/playwright';

settingsTest(
  qase(
    [1677, 2260],
    'Check Light UI theme in Projects page and change it to "System theme"',
  ),
  async ({ yourAccountPage, dashboardPage, mainPage, teamPage }) => {
    const { settings } = yourAccountPage;

    await settingsTest.step(
      '(1677) Check Light UI theme in Projects page',
      async () => {
        await settingsTest.step(
          'Select the Light UI theme in Settings',
          async () => {
            await settings.selectUiTheme(UiTheme.Light);
            await yourAccountPage.backToDashboard();
          },
        );

        await settingsTest.step(
          'Create a file and go back to the Projects page',
          async () => {
            await dashboardPage.hideLibrariesAndTemplatesCarrousel();
            await dashboardPage.createFileViaPlaceholder();
            await mainPage.isMainPageLoaded();
            await mainPage.backToDashboardFromFileEditor('Personal Projects');
            await dashboardPage.filesGrid.waitForNewFileThumbnail(
              'New File 1',
              null,
            );
          },
        );

        await settingsTest.step(
          'Verify the Projects page is shown with the Light theme',
          async () => {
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
          await settings.emulateSystemColorScheme('dark');
          await settings.selectUiTheme(UiTheme.System);
          await settings.checkAppliedTheme('dark');
        },
      );

      await settingsTest.step(
        'Change the system setting to light: the UI turns light',
        async () => {
          await settings.emulateSystemColorScheme('light');
          await settings.checkAppliedTheme('light');
        },
      );
    });
  },
);
