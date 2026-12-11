import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ mainPage }) => {
    await mainPage.createDefaultTextLayer();
  });

  demoAccountFileTest(
    qase([421], 'Search text by name'),
    async ({ mainPage, layersTab }) => {
      const firstText = 'Hello world!';
      const secondText = 'Second text';
      const thirdText = 'Third text';

      const renamedFirstText = 'new test text';
      const renamedSecondText = 'test text';
      const renamedThirdText = 'abcd';

      await demoAccountFileTest.step('Create text layers', async () => {
        await mainPage.createTextLayerByCoordinates(100, 200, secondText);
        await mainPage.createTextLayerByCoordinates(100, 300, thirdText);
      });

      await demoAccountFileTest.step(
        'Rename text layers and assert expected layer name',
        async () => {
          await layersPanelPage.doubleClickLayerOnLayersTab(firstText);
          await layersPanelPage.typeNameCreatedLayerAndEnter(renamedFirstText);
          await layersPanelPage.isLayerNameDisplayed(renamedFirstText);

          await layersPanelPage.doubleClickLayerOnLayersTab(secondText);
          await layersPanelPage.typeNameCreatedLayerAndEnter(renamedSecondText);
          await layersPanelPage.isLayerNameDisplayed(renamedSecondText);

          await layersPanelPage.doubleClickLayerOnLayersTab(thirdText);
          await layersPanelPage.typeNameCreatedLayerAndEnter(renamedThirdText);
          await layersPanelPage.isLayerNameDisplayed(renamedThirdText);
        },
      );

      await demoAccountFileTest.step(
        `Type in search: ${renamedFirstText} and assert 1st Text is filtered`,
        async () => {
          await layersTab.search.openLayerSearchBar();
          await layersTab.search.searchLayer(renamedFirstText);
          await layersPanelPage.isLayerNameDisplayed(renamedFirstText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedSecondText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedThirdText);
          await layersTab.search.clearLayerSearchBar();
        },
      );

      await demoAccountFileTest.step(
        `Type in search "test Text" and assert 1st & 2nd Texts are filtered`,
        async () => {
          await layersTab.search.searchLayer('test Text');
          await layersPanelPage.isLayerNameDisplayed(renamedFirstText);
          await layersPanelPage.isLayerNameDisplayed(renamedSecondText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedThirdText);
          await layersTab.search.clearLayerSearchBar();
        },
      );

      await demoAccountFileTest.step(
        `Type in search "ABCD" and assert 3rd Text is filtered`,
        async () => {
          await layersTab.search.searchLayer('ABCD');
          await layersPanelPage.isLayerNameDisplayed(renamedThirdText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedFirstText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedSecondText);
          await layersTab.search.clearLayerSearchBar();
        },
      );

      await demoAccountFileTest.step(
        `Type in search "qwe" and assert no texts are filtered`,
        async () => {
          await layersTab.search.searchLayer('qwe');
          await layersPanelPage.isLayerNameNotDisplayed(renamedFirstText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedSecondText);
          await layersPanelPage.isLayerNameNotDisplayed(renamedThirdText);
        },
      );
    },
  );

  demoAccountFileTest(qase([429], 'Search fonts'), async () => {
    const fontName1 = 'Unlock';
    const fontName2 = 'Acme';
    const fontName3 = 'Source';
    const fontName4 = 'abcd';

    await demoAccountFileTest.step(
      `Search: "${fontName1}" and assert 1st Font is filtered`,
      async () => {
        await designPanelPage.openTypographyFontDropdown();
        await designPanelPage.searchTypographyFontFromSearch(fontName1);
        await designPanelPage.isTypographyFontItemVisible(fontName1);
        await designPanelPage.clearTypographyFontSearchBar();
      },
    );

    await demoAccountFileTest.step(
      `Search: "${fontName2}" and assert 2nd Font is filtered`,
      async () => {
        await designPanelPage.searchTypographyFontFromSearch(fontName2);
        await designPanelPage.isTypographyFontItemVisible(fontName2);
        await designPanelPage.clearTypographyFontSearchBar();
      },
    );

    await demoAccountFileTest.step(
      `Search: "${fontName3}" and assert 4 fonts which contain "${fontName3}" are found`,
      async () => {
        await designPanelPage.searchTypographyFontFromSearch(fontName3);
        await designPanelPage.isTypographyFontItemVisible('Source Code Pro');
        await designPanelPage.isTypographyFontItemVisible('Source Sans 3');
        await designPanelPage.isTypographyFontItemVisible('Source Sans Pro');
        await designPanelPage.isTypographyFontItemVisible('Source Serif 4');
        await designPanelPage.clearTypographyFontSearchBar();
      },
    );

    await demoAccountFileTest.step(
      `Search: "${fontName4}" and assert No results are found`,
      async () => {
        await designPanelPage.searchTypographyFontFromSearch(fontName4);
        await designPanelPage.isTypographyFontItemNotVisible(fontName4);
      },
    );
  });
});
