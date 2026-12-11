import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { StrokeCap } from '@pages/workspace/right-sidebar/design-tab/stroke/stroke-section-component';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page }) => {
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
});

demoAccountFileTest(
  qase([3403], 'Draw an arrow using the toolbar Arrow tool with press-and-drag'),
  async ({ mainPage, layersTab, designTab }) => {
    await demoAccountFileTest.step(
      'Click the Arrow tool icon in the toolbar.',
      async () => {
        await mainPage.clickCreateArrowButton();
        await mainPage.isShapeToolActive('arrow');
      },
    );

    await demoAccountFileTest.step(
      'Press and drag from a starting point to an ending point on the canvas, then release.',
      async () => {
        await mainPage.dragOnViewport(400, 400, 400, 600);
        await mainPage.isCreatedLayerVisible();
        await layersTab.checkLayerRowIsVisible('Path');
        await mainPage.clickOnDesignTab();
        await designTab.measures.checkSizeHasValues({
          width: '0.01',
          height: '200',
        });
        await designTab.stroke.checkStrokeCaps(StrokeCap.None, StrokeCap.Triangle);
        await expect(mainPage.viewport).toHaveScreenshot('arrow-line.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );
  },
);

demoAccountFileTest(
  qase(
    [3412],
    'Draw an arrow with a single click and no drag creates a default arrow',
  ),
  async ({ mainPage, layersTab, designTab }) => {
    await demoAccountFileTest.step(
      'Select the Arrow tool from the toolbar.',
      async () => {
        await mainPage.clickCreateArrowButton();
        await mainPage.isShapeToolActive('arrow');
      },
    );

    await demoAccountFileTest.step(
      'Click once on the canvas without dragging and release immediately at the same point.',
      async () => {
        await mainPage.clickViewportByCoordinates(400, 400);
      },
    );

    await demoAccountFileTest.step(
      'Observe the canvas for any shape creation.',
      async () => {
        await layersPanelPage.isVisibleLayersCount(1);
        await layersTab.checkLayerRowIsVisible('Path');
        await mainPage.clickOnDesignTab();
        await designTab.measures.checkSizeHasValues({
          width: '100',
          height: '0.01',
        });
        await designPanelPage.checkStrokeWidth('1');
        await designTab.stroke.checkStrokeCaps(StrokeCap.None, StrokeCap.Triangle);
      },
    );
  },
);
