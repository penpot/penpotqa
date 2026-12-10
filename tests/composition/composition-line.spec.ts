import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { StrokeCap } from '@pages/workspace/right-sidebar/design-tab/stroke/stroke-section-component';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  designPanelPage = new DesignPanelPage(page);
});

demoAccountFileTest(
  qase([3400], 'Draw a line using the toolbar Line tool with press-and-drag'),
  async ({ mainPage, layersTab, designTab }) => {
    await demoAccountFileTest.step(
      'Click the Line tool icon in the toolbar.',
      async () => {
        await mainPage.clickCreateLineButton();
        await mainPage.isShapeToolActive('line');
      },
    );

    await demoAccountFileTest.step(
      'Press and drag from a starting point to an ending point on the canvas, then release.',
      async () => {
        await mainPage.dragOnViewport(400, 400, 600, 600);
        await mainPage.isCreatedLayerVisible();
        await layersTab.checkLayerRowIsVisible('Path');
        await mainPage.clickOnDesignTab();
        await designTab.measures.checkSizeWidth('200');
        await designTab.measures.checkSizeHeight('200');
        await designPanelPage.checkStrokeWidth('1');
        await designTab.stroke.checkStrokeHexCode('#000000');
        await designTab.stroke.checkStrokeCaps(StrokeCap.None, StrokeCap.None);
        await expect(mainPage.viewport).toHaveScreenshot('line.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );
  },
);
