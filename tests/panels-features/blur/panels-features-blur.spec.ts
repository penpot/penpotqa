import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import {
  BlurSectionComponent,
  BlurType,
} from '@pages/workspace/right-sidebar/design-tab/blur-section-component';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;
let blur: BlurSectionComponent;

demoAccountFileTest.beforeEach(async ({ page }) => {
  layersPanelPage = new LayersPanelPage(page);
  designPanelPage = new DesignPanelPage(page);
  blur = new WorkspacePage(page).rightSidebar.designTab.blur;
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ mainPage }) => {
    await mainPage.createDefaultTextLayerByCoordinates(100, 100);
    await mainPage.createDefaultEllipseByCoordinates(100, 100);
  });

  demoAccountFileTest(
    qase([3056, 3049], 'Create a background blur and add shadow'),
    async ({ mainPage }) => {
      await demoAccountFileTest.step('3056 Create a background blur', async () => {
        await demoAccountFileTest.step(
          'Add a background blur to the ellipse',
          async () => {
            await blur.addBlur();
            await blur.selectBlurType(BlurType.Background);
            await mainPage.waitForChangeIsSaved();
          },
        );

        await demoAccountFileTest.step(
          'Change the opacity fill in the ellipse',
          async () => {
            await designPanelPage.changeOpacityForFill('30');
            await mainPage.waitForChangeIsSaved();
            await mainPage.clickViewportTwice();
          },
        );

        await demoAccountFileTest.step('Check the background blur', async () => {
          await expect(mainPage.viewport).toHaveScreenshot('background-blur.png', {
            mask: mainPage.maskViewport(),
          });
        });
      });

      await demoAccountFileTest.step(
        '3049 Shadow renders correctly with background blur',
        async () => {
          await demoAccountFileTest.step('Add shadow to the ellipse', async () => {
            await layersPanelPage.selectLayerByName('Ellipse');
            await designPanelPage.clickAddShadowButton();
            await mainPage.waitForChangeIsSaved();
            await mainPage.clickViewportTwice();
          });

          await demoAccountFileTest.step(
            'Check the background blur with shadow',
            async () => {
              await expect(mainPage.viewport).toHaveScreenshot(
                'background-blur-with-shadow.png',
                {
                  mask: mainPage.maskViewport(),
                },
              );
            },
          );
        },
      );
    },
  );
});
