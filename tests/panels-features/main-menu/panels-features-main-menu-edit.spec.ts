import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page, mainPage }) => {
  layersPanelPage = new LayersPanelPage(page);
  await mainPage.createTextLayerByCoordinates(200, 200, 'Test 1');
  await mainPage.clickViewportTwice();
  await mainPage.createTextLayerByCoordinates(200, 400, 'Test 2');
  await mainPage.clickViewportTwice();
  await mainPage.createTextLayerByCoordinates(200, 600, 'Test 3');
  await mainPage.clickViewportTwice();
  await mainPage.openFindAndReplaceViaShortcut();
});

demoAccountFileTest(
  qase([2882], 'Replace All updates text content on canvas'),
  async ({ mainPage, layersTab }) => {
    const searchText = 'Test';
    const replaceText = 'Bar';

    await demoAccountFileTest.step(
      'Select "Text content" scope in Find & Replace',
      async () => {
        await layersPanelPage.selectFindAndReplaceOption('Text content');
      },
    );

    await demoAccountFileTest.step(`Search for "${searchText}"`, async () => {
      await layersTab.search.searchLayer(searchText);
    });

    await demoAccountFileTest.step('Verify all three layers are found', async () => {
      await layersPanelPage.isLayerNameDisplayed('Test 1');
      await layersPanelPage.isLayerNameDisplayed('Test 2');
      await layersPanelPage.isLayerNameDisplayed('Test 3');
    });

    await demoAccountFileTest.step(
      `Replace all occurrences with "${replaceText}" and search for it`,
      async () => {
        await layersPanelPage.fillReplaceWithInput(replaceText);
        await layersPanelPage.clickReplaceAllButton();
        await layersTab.search.searchLayer(replaceText);
      },
    );

    await demoAccountFileTest.step('Verify the updated names', async () => {
      await layersPanelPage.isLayerNameDisplayed('Bar 1');
      await layersPanelPage.isLayerNameDisplayed('Bar 2');
      await layersPanelPage.isLayerNameDisplayed('Bar 3');
      await expect(mainPage.viewport).toHaveScreenshot(
        'replace-all-text-content.png',
        {
          mask: mainPage.maskViewport(),
        },
      );
    });

    await demoAccountFileTest.step(`Search for "${searchText}" again`, async () => {
      await layersTab.search.clearLayerSearchBar();
      await layersTab.search.searchLayer(searchText);
    });

    await demoAccountFileTest.step(
      'Verify the original names are no longer present',
      async () => {
        await layersPanelPage.isLayerNameNotDisplayed('Test 1');
        await layersPanelPage.isLayerNameNotDisplayed('Test 2');
        await layersPanelPage.isLayerNameNotDisplayed('Test 3');
      },
    );
  },
);

demoAccountFileTest(
  qase([2883], 'Replace All updates layer names'),
  async ({ layersTab }) => {
    const searchText = 'Test';
    const replaceText = 'Final';

    await demoAccountFileTest.step(
      'Select "Layer name" scope in Find & Replace',
      async () => {
        await layersPanelPage.selectFindAndReplaceOption('Layer names');
      },
    );

    await demoAccountFileTest.step(`Search for "${searchText}"`, async () => {
      await layersTab.search.searchLayer(searchText);
    });

    await demoAccountFileTest.step('Verify all three layers are found', async () => {
      await layersPanelPage.isLayerNameDisplayed('Test 1');
      await layersPanelPage.isLayerNameDisplayed('Test 2');
      await layersPanelPage.isLayerNameDisplayed('Test 3');
    });

    await demoAccountFileTest.step(
      `Replace all occurrences with "${replaceText}" and search for it`,
      async () => {
        await layersPanelPage.fillReplaceWithInput(replaceText);
        await layersPanelPage.clickReplaceAllButton();
        await layersTab.search.searchLayer(replaceText);
      },
    );

    await demoAccountFileTest.step('Verify the updated names', async () => {
      await layersPanelPage.isLayerNameDisplayed('Final 1');
      await layersPanelPage.isLayerNameDisplayed('Final 2');
      await layersPanelPage.isLayerNameDisplayed('Final 3');
    });

    await demoAccountFileTest.step(`Search for "${searchText}" again`, async () => {
      await layersTab.search.clearLayerSearchBar();
      await layersTab.search.searchLayer(searchText);
    });

    await demoAccountFileTest.step(
      'Verify the original names are no longer present',
      async () => {
        await layersPanelPage.isLayerNameNotDisplayed('Test 1');
        await layersPanelPage.isLayerNameNotDisplayed('Test 2');
        await layersPanelPage.isLayerNameNotDisplayed('Test 3');
      },
    );
  },
);
