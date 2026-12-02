import {
  PLUGIN_API_TEST_SUITE_MANIFEST_URL,
  PLUGIN_API_TEST_SUITE_RUN_TIMEOUT,
  PluginApiTestSuiteComponent,
} from '@pages/workspace/plugin-api-test-suite-component';
import { PluginsPage } from '@pages/workspace/plugins-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let pluginApiTestSuite: PluginApiTestSuiteComponent;
let pluginsPage: PluginsPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  pluginApiTestSuite = new PluginApiTestSuiteComponent(page);
  pluginsPage = new PluginsPage(page);
});

demoAccountFileTest(
  qase([1837, 1839, 1844], 'Install, open and delete a plugin'),
  async () => {
    await demoAccountFileTest.step(
      '1837, Install a plugin by URL (via plugin icon in toolbar)',
      async () => {
        await pluginsPage.clickPluginsButton();
        await pluginsPage.isPluginManagerModalVisible();
        await pluginsPage.setPluginLoremIpsumUrl();
        await pluginsPage.clickOnInstallPluginButton();
        await pluginsPage.clickOnAllowPluginButton();
        await pluginsPage.isInstalledPluginsCount(1);
        await pluginsPage.isOpenPluginButtonVisible();
        await pluginsPage.clickClosePluginPanelButton();
        await pluginsPage.isPluginManagerModalNotVisible();
      },
    );

    await demoAccountFileTest.step(
      '1844, Open a plugin (via Main menu 3 dots > Plugins > plugin name)',
      async () => {
        await pluginsPage.clickMainMenuButton();
        await pluginsPage.clickPluginsMainMenuItem();
        await pluginsPage.clickLoremIpsumButton();
        await pluginsPage.isLoremIpsumPluginVisible();
      },
    );

    await demoAccountFileTest.step(
      '1839, Delete a plugin from the "Plugins Manager" modal (via delete icon button)',
      async () => {
        await pluginsPage.clickMainMenuButton();
        await pluginsPage.clickPluginsMainMenuItem();
        await pluginsPage.clickPluginsManagerButton();
        await pluginsPage.clickOnDeletePluginButton();
        await pluginsPage.clickOnConfirmDeletePluginButton();
        await pluginsPage.isInstalledPluginsCount(0);
        await pluginsPage.isNoPluginMessageVisible();
      },
    );
  },
);

demoAccountFileTest.describe('Plugin API Test Suite', () => {
  // No retries: a failed API test is rarely fixed by running the ~7-minute suite
  // again, and the failure message already lists the failed API tests.
  demoAccountFileTest.describe.configure({ retries: 0 });

  demoAccountFileTest(
    qase([3684], 'Run all tests from the Plugin API Test Suite'),
    async () => {
      demoAccountFileTest.setTimeout(
        demoAccountFileTest.info().timeout + PLUGIN_API_TEST_SUITE_RUN_TIMEOUT,
      );

      await demoAccountFileTest.step(
        'Setup: install the Plugin API Test Suite plugin',
        async () => {
          await pluginsPage.clickPluginsButton();
          await pluginsPage.setPluginUrl(PLUGIN_API_TEST_SUITE_MANIFEST_URL);
          await pluginsPage.clickOnInstallPluginButton();
          await pluginsPage.clickOnAllowPluginButton();
          await pluginsPage.isInstalledPluginsCount(1);
        },
      );

      await demoAccountFileTest.step(
        'Open the plugin from the Plugins modal',
        async () => {
          await pluginsPage.clickOpenPluginButton();
          await pluginsPage.isPluginManagerModalNotVisible();
          await pluginApiTestSuite.checkPluginIsVisible();
        },
      );

      await demoAccountFileTest.step('Run all the tests', async () => {
        await pluginApiTestSuite.clickRunAllButton();
        await pluginApiTestSuite.checkRunIsInProgress();
      });

      await demoAccountFileTest.step('Expand the Colors group', async () => {
        await pluginApiTestSuite.clickGroup('Colors');
        await pluginApiTestSuite.checkGroupHasPassed('Colors');
        await pluginApiTestSuite.checkGroupTestRows('Colors');
      });

      await demoAccountFileTest.step(
        'Wait for the whole suite to complete',
        async () => {
          await pluginApiTestSuite.waitForRunToFinish();
        },
      );

      await demoAccountFileTest.step(
        'Check that all the API tests pass',
        async () => {
          await pluginApiTestSuite.checkAllTestsPassed();
        },
      );

      await demoAccountFileTest.step('Check the API coverage', async () => {
        await pluginApiTestSuite.checkApiCoverageIsVisible();
        await pluginApiTestSuite.expandCoverageByInterface();
        await pluginApiTestSuite.checkCoverageInterfacesAreVisible();
      });
    },
  );
});
