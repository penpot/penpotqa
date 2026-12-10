import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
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
  qase(
    [879],
    'Union of 2 shapes (enable/disable) - via design panel and shortcut CTRL ALT U',
  ),
  async ({ mainPage, workspacePage, layersTab, canvas, designTab }) => {
    const ellipseColor = '#B1B2B5';

    await demoAccountFileTest.step('Create a rectangle and an ellipse', async () => {
      await mainPage.createDefaultRectangleByCoordinates(300, 300);
      await mainPage.createDefaultEllipseByCoordinates(500, 300);
      await layersTab.checkLayerRowIsVisible('Rectangle');
      await layersTab.checkLayerRowIsVisible('Ellipse');
      await designPanelPage.isFillHexCodeSet(ellipseColor);
    });

    await demoAccountFileTest.step(
      'Fill the rectangle to another color',
      async () => {
        await layersTab.selectLayer('Rectangle');
        await designPanelPage.typeFillHexCode('FF0000');
        await designPanelPage.isFillHexCodeSet('#ff0000');
      },
    );

    await demoAccountFileTest.step(
      'Drag the rectangle to partially overlap ellipse (ellipse on top)',
      async () => {
        await canvas.dragShape({ x: 300, y: 300 }, { x: 440, y: 300 });
        // Shapes are 100x100 centered on the click: rectangle 390-490, ellipse 450-550
        await workspacePage.checkLayerPositions({ Rectangle: { x: 390, y: 250 } });
        await layersTab.checkLayerOrder(['Ellipse', 'Rectangle']);
        await mainPage.clickViewportTwice();
      },
    );

    await demoAccountFileTest.step('Select created shapes', async () => {
      await mainPage.pressSelectAllShortcut();
      await layersTab.checkSelectedLayersCount(2);
    });

    await demoAccountFileTest.step('Click CTRL+ALT+U combination', async () => {
      await mainPage.pressKeyboardShortcut('Control+Alt+U');
      await layersPanelPage.isNumLayerNameVisible('Union', 1);
      await layersTab.checkLayerIsChildOf('Ellipse', 'Union');
      await layersTab.checkLayerIsChildOf('Rectangle', 'Union');
      await designPanelPage.isFillHexCodeSet(ellipseColor);
      // Deselect, so the handles aren't in the snapshot
      await mainPage.clickViewportTwice();
      await expect(mainPage.viewport).toHaveScreenshot(
        'union-rectangle-ellipse.png',
        {
          mask: mainPage.maskViewport(),
        },
      );
    });

    await demoAccountFileTest.step(
      'Select the Union and press SHIFT+G (Ungroup)',
      async () => {
        await layersTab.selectLayer('Union');
        await mainPage.pressKeyboardShortcut('Shift+G');
        await layersPanelPage.isNumLayerNameVisible('Union', 0);
        await layersTab.checkLayerOrder(['Ellipse', 'Rectangle']);
      },
    );

    await demoAccountFileTest.step(
      'Select both shapes and click the Union button at the top of the Design tab',
      async () => {
        await mainPage.pressSelectAllShortcut();
        await layersTab.checkSelectedLayersCount(2);
        await designTab.boolean.applyOperation('Union');
        await designTab.boolean.checkOperationSelected('Union');
        await layersPanelPage.isNumLayerNameVisible('Union', 1);
        await layersTab.checkLayerIsChildOf('Ellipse', 'Union');
        await layersTab.checkLayerIsChildOf('Rectangle', 'Union');
        await designPanelPage.isFillHexCodeSet(ellipseColor);
      },
    );
  },
);
