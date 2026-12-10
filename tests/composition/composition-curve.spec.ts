import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

demoAccountFileTest.describe(() => {
  demoAccountFileTest(
    qase([483], 'Create curve line (Toolbar)'),
    async ({ mainPage, layersTab }) => {
      await demoAccountFileTest.step(
        'Click Curve icon in the toolbar (on the left)',
        async () => {
          await mainPage.clickCreateCurveButton();
        },
      );

      await demoAccountFileTest.step('Hover mouse to the canvas', async () => {
        await mainPage.viewport.hover();
      });

      await demoAccountFileTest.step(
        'Hold LMB, move the mouse and release LMB',
        async () => {
          await mainPage.drawCurve(900, 300, 600, 200);
          await mainPage.isCreatedLayerVisible();
          await layersTab.checkLayerRowIsVisible('Path');
          await expect(mainPage.viewport).toHaveScreenshot('curve.png', {
            mask: mainPage.maskViewport(),
          });
        },
      );
    },
  );
});
