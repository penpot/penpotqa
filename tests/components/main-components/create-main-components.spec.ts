import { AssetsPanelPage } from '@pages/workspace/assets-panel-page';
import { ColorPalettePage } from '@pages/workspace/color-palette-page';
import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let assetsPanelPage: AssetsPanelPage;
let colorPalettePage: ColorPalettePage;
let designPanelPage: DesignPanelPage;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.beforeEach(async ({ page, mainPage }) => {
  assetsPanelPage = new AssetsPanelPage(page);
  colorPalettePage = new ColorPalettePage(page);
  designPanelPage = new DesignPanelPage(page);
  layersPanelPage = new LayersPanelPage(page);
  await mainPage.clickMoveButton();
});

demoAccountFileTest(qase([1273], 'Create component shape'), async ({ mainPage }) => {
  await demoAccountFileTest.step('Create rectangle and component', async () => {
    await mainPage.createDefaultRectangleByCoordinates(200, 300);
    await mainPage.createComponentViaRightClick();
    await mainPage.waitForChangeIsSaved();
  });

  await demoAccountFileTest.step('Verify component in assets tab', async () => {
    await assetsPanelPage.clickAssetsTab();
    await assetsPanelPage.expandComponentsBlockOnAssetsTab();
    await assetsPanelPage.isComponentAddedToFileLibraryComponents();
    expect(await assetsPanelPage.getComponentThumbnailBuffer()).toMatchSnapshot(
      'rectangle-component-thumbnail.png',
    );
  });
});

demoAccountFileTest(
  qase([1312], 'Drag a component from assets tab and drop into workspace'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step('Create ellipse and component', async () => {
      await mainPage.createDefaultEllipseByCoordinates(200, 300);
      await mainPage.createComponentViaRightClick();
      await mainPage.waitForChangeIsSaved();
    });

    await demoAccountFileTest.step('Drag component to canvas', async () => {
      await assetsPanelPage.clickAssetsTab();
      await assetsPanelPage.expandComponentsBlockOnAssetsTab();
      await assetsPanelPage.dragComponentOnCanvas(50, 100);
      await mainPage.waitForChangeIsSaved();
      await layersPanelPage.openLayersTab();
      await layersPanelPage.isCopyComponentOnLayersTabVisibleWithName('Ellipse');
    });

    await demoAccountFileTest.step(
      'Verify component on canvas and layers panel',
      async () => {
        await designPanelPage.isWidthAndHeightForLayer('100', '100');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Ellipse');
      },
    );
  },
);

demoAccountFileTest(
  qase([1431], 'Create component from rectangle by clicking CTRL K'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create rectangle component via shortcut',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(200, 300);
        await mainPage.createComponentViaShortcut();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify rectangle component on canvas and layers panel',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Rectangle');
      },
    );
  },
);

demoAccountFileTest(
  qase([1432], 'Create component from ellipse by clicking CTRL K'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create ellipse component via shortcut',
      async () => {
        await mainPage.createDefaultEllipseByCoordinates(200, 300);
        await mainPage.createComponentViaShortcut();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify ellipse component on canvas and layers panel',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Ellipse');
      },
    );
  },
);

demoAccountFileTest(
  qase([1433], 'Create component from board by clicking CTRL K'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create board component via shortcut',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(200, 300);
        await mainPage.createComponentViaShortcut(true);
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify board component on canvas and layers panel',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Board');
      },
    );
  },
);

demoAccountFileTest(
  qase([1434], 'Create component from text by right-click'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create text component via right-click',
      async () => {
        await mainPage.createDefaultTextLayer();
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify text component on canvas, layers panel and assets tab',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName(
          'Hello World!',
        );
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.expandComponentsBlockOnAssetsTab();
        await assetsPanelPage.isComponentAddedToFileLibraryComponents();
        expect(await assetsPanelPage.getComponentThumbnailBuffer()).toMatchSnapshot(
          'text-component-thumbnail.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([1435], 'Create component from image by right-click'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create image component via right-click',
      async () => {
        await mainPage.uploadImage('images/sample.jpeg');
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify image component on canvas, layers panel and assets tab',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('sample');
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.expandComponentsBlockOnAssetsTab();
        await assetsPanelPage.isComponentAddedToFileLibraryComponents();
        expect(await assetsPanelPage.getComponentThumbnailBuffer()).toMatchSnapshot(
          'image-component-thumbnail.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([1436], 'Create component from path by right-click'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create path component via right-click',
      async () => {
        await mainPage.createDefaultClosedPath();
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify path component on canvas, layers panel and assets tab',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Path');
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.expandComponentsBlockOnAssetsTab();
        await assetsPanelPage.isComponentAddedToFileLibraryComponents();
        expect(await assetsPanelPage.getComponentThumbnailBuffer()).toMatchSnapshot(
          'path-component-thumbnail.png',
        );
      },
    );
  },
);

demoAccountFileTest(
  qase([3255], 'Create component from curve by right-click'),
  async ({ mainPage }) => {
    await demoAccountFileTest.step(
      'Create curve component via right-click on layers tab',
      async () => {
        await mainPage.createDefaultCurveLayer();
        await layersPanelPage.createComponentViaRightClickLayers();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify curve component on canvas, layers panel and assets tab',
      async () => {
        await designPanelPage.isComponentTypeVisible('Main');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Path');
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.expandComponentsBlockOnAssetsTab();
        await assetsPanelPage.isComponentAddedToFileLibraryComponents();
        // Curve's bounding box varies between runs, so byte comparison doesn't work here.
        await expect(
          assetsPanelPage.assetsPanel,
          'Assets panel should match screenshot with curve component',
        ).toHaveScreenshot('curve-component-asset.png', {
          mask: [assetsPanelPage.librariesOpenModalButton],
        });
      },
    );
  },
);

demoAccountFileTest(qase([1291], 'Undo component'), async ({ mainPage }) => {
  await demoAccountFileTest.step(
    'Create rectangle component and change rotation',
    async () => {
      await mainPage.createDefaultRectangleByCoordinates(200, 300);
      await mainPage.createComponentViaRightClick();
      await mainPage.waitForChangeIsSaved();
      await mainPage.clickOnLayerOnCanvas();
      await designPanelPage.changeRotationForLayer('200');
      await mainPage.isCornerHandleVisible();
    },
  );

  await demoAccountFileTest.step(
    'Verify component after rotation change',
    async () => {
      await expect(
        mainPage.viewport,
        'Viewport should match screenshot with rotated component',
      ).toHaveScreenshot('component-change_rotation.png', {
        mask: mainPage.maskViewport(),
      });
    },
  );

  await demoAccountFileTest.step('Undo rotation change', async () => {
    await mainPage.clickShortcutCtrlZ();
    await mainPage.isCornerHandleVisible();
  });

  await demoAccountFileTest.step('Verify component after undo', async () => {
    await expect(
      mainPage.viewport,
      'Viewport should match screenshot after undoing rotation change',
    ).toHaveScreenshot('component-change_rotation-undo.png', {
      mask: mainPage.maskViewport(),
    });
  });
});

demoAccountFileTest(
  qase([1530], 'Create multiple components from rectangle and ellipse'),
  async ({ mainPage, layersTab, canvas }) => {
    await demoAccountFileTest.step(
      'Create multiple components from rectangle and ellipse',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(200, 300);
        await mainPage.createDefaultEllipseByCoordinates(400, 600, true);
        await mainPage.clickMainMenuButton();
        await mainPage.clickEditMainMenuItem();
        await mainPage.clickSelectAllMainMenuSubItem();
        await mainPage.createComponentsMultipleShapesRightClick(false);
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      'Verify multiple components on canvas, layers panel and assets tab',
      async () => {
        await expect(
          mainPage.viewport,
          'Viewport should match screenshot with multiple components',
        ).toHaveScreenshot('multiple-components-canvas.png', {
          mask: mainPage.maskViewport(),
        });
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Rectangle');
        await layersPanelPage.isMainComponentOnLayersTabVisibleWithName('Ellipse');
        await layersTab.checkSelectedLayersCount(1);
        await layersTab.checkLayerWithNameIsSelected('Ellipse');
        await canvas.checkMainComponentTitleIsVisible('Rectangle');
        await canvas.checkMainComponentTitleIsVisible('Ellipse');
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.expandComponentsBlockOnAssetsTab();
        await assetsPanelPage.isComponentVisibleInAssetsTab('Ellipse');
        await assetsPanelPage.isSecondComponentVisibleInAssetsTab('Rectangle');
      },
    );
  },
);

demoAccountFileTest(
  qase([1751], 'Grouping component copies'),
  async ({ mainPage }) => {
    await demoAccountFileTest.slow();
    const groupName = 'Group';

    await demoAccountFileTest.step(
      'Create two components and duplicate layers for grouping',
      async () => {
        await mainPage.createDefaultEllipseByCoordinates(200, 200);
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await mainPage.createDefaultRectangleByCoordinates(500, 200, true);
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await mainPage.clickViewportTwice();
        await mainPage.waitForChangeIsSaved();
        await mainPage.clickMainMenuButton();
        await mainPage.clickEditMainMenuItem();
        await mainPage.clickSelectAllMainMenuSubItem();
        await mainPage.waitForChangeIsSaved();
        await mainPage.duplicateLayerViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await mainPage.groupLayerViaRightClick();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step(
      `Verify "${groupName}" group is visible in layers panel with copy components`,
      async () => {
        await layersPanelPage.expandGroupOnLayersTab(groupName);
        await expect(
          layersPanelPage.layersSidebar,
          'Layers sidebar should match screenshot with grouped copy components',
        ).toHaveScreenshot('copy-components-group-layers.png');
      },
    );
  },
);

demoAccountFileTest(
  qase([1749], 'Change group shadow color'),
  async ({ mainPage }) => {
    await demoAccountFileTest.slow();

    await demoAccountFileTest.step(
      'Create rectangle component and group with shadow',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(200, 200);
        await mainPage.createComponentViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await mainPage.groupLayerViaRightClick();
        await mainPage.waitForChangeIsSaved();
        await designPanelPage.clickAddGroupShadowButton();
        await mainPage.waitForChangeIsSaved();
      },
    );

    await demoAccountFileTest.step('Change shadow color to red', async () => {
      await designPanelPage.clickShadowActionsButton();
      await designPanelPage.clickShadowColorIcon();
      await colorPalettePage.setHex('#ff0000');
      await mainPage.clickViewportTwice();
      await mainPage.waitForChangeIsSaved();
    });

    await demoAccountFileTest.step(
      'Verify shadow color change on canvas',
      async () => {
        await expect(
          mainPage.viewport,
          'Viewport should match screenshot with red group shadow',
        ).toHaveScreenshot('components-change-group-shadow-color.png', {
          mask: mainPage.maskViewport(),
        });
      },
    );
  },
);

demoAccountFileTest(
  qase([1287], 'Search items in Components'),
  async ({ mainPage }) => {
    const component1Name = 'new test component';
    const component2Name = 'test component';
    const component3Name = 'abcd';

    await demoAccountFileTest.step(
      'Create 4 components with specific names',
      async () => {
        await mainPage.createDefaultBoardByCoordinates(100, 200);
        await layersPanelPage.doubleClickLayerOnLayersTab('Board');
        await layersPanelPage.typeNameCreatedLayerAndEnter(component1Name);
        await mainPage.waitForChangeIsSaved();
        await mainPage.createComponentViaRightClickFromLayerByName(component1Name);

        await mainPage.createDefaultBoardByCoordinates(300, 200);
        await layersPanelPage.doubleClickLayerOnLayersTab('Board');
        await layersPanelPage.typeNameCreatedLayerAndEnter(component2Name);
        await mainPage.waitForChangeIsSaved();
        await mainPage.createComponentViaRightClickFromLayerByName(component2Name);

        await mainPage.createDefaultBoardByCoordinates(500, 200);
        await layersPanelPage.doubleClickLayerOnLayersTab('Board');
        await layersPanelPage.typeNameCreatedLayerAndEnter(component3Name);
        await mainPage.waitForChangeIsSaved();
        await mainPage.createComponentViaRightClickFromLayerByName(component3Name);

        const component4Name = '1234';
        await mainPage.createDefaultBoardByCoordinates(700, 200);
        await layersPanelPage.doubleClickLayerOnLayersTab('Board');
        await layersPanelPage.typeNameCreatedLayerAndEnter(component4Name);
        await mainPage.waitForChangeIsSaved();
        await mainPage.createComponentViaRightClickFromLayerByName(component4Name);
      },
    );

    await demoAccountFileTest.step(
      'Search components by name in assets tab',
      async () => {
        await assetsPanelPage.clickAssetsTab();
        await assetsPanelPage.searchInAssetsTab(component1Name);
        await assetsPanelPage.isComponentVisibleInAssetsTab(component1Name);
        await assetsPanelPage.clearSearchInputInAssetsTab();

        await assetsPanelPage.searchInAssetsTab(component2Name);
        await assetsPanelPage.isComponentVisibleInAssetsTab(component1Name);
        await assetsPanelPage.isSecondComponentVisibleInAssetsTab(component2Name);
        await assetsPanelPage.clearSearchInputInAssetsTab();

        await assetsPanelPage.searchInAssetsTab(component3Name);
        await assetsPanelPage.isComponentVisibleInAssetsTab(
          component3Name.toUpperCase(),
        );
        await assetsPanelPage.clearSearchInputInAssetsTab();

        const invalidComponentName = 'qwe';
        await assetsPanelPage.searchInAssetsTab(invalidComponentName);
        await assetsPanelPage.isComponentNotVisibleInAssetsTab();
      },
    );
  },
);
