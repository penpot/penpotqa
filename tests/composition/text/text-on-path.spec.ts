import { DesignPanelPage } from '@pages/workspace/design-panel-page';
import type { MainPage } from '@pages/workspace/main-page';
import { PathEditorPage } from '@pages/workspace/toolbar/path-editor/path-editor-page';
import type { Point } from '@pages/workspace/toolbar/path-editor/path-geometry';
import { expect } from '@playwright/test';
import { demoAccountFileTest } from 'fixtures';

// No Qase cases yet for this feature: wrap the titles in qase([<id>], …) once QA
// creates them.

const TEXT = 'Hello world!';

const textOnPathTest = demoAccountFileTest.extend<{
  designPanelPage: DesignPanelPage;
  pathEditorPage: PathEditorPage;
}>({
  designPanelPage: async ({ page }, use) => use(new DesignPanelPage(page)),
  pathEditorPage: async ({ page }, use) => use(new PathEditorPage(page)),
});

/**
 * Zooms to the selected text and deselects it, so the snapshot shows the letters
 * large: at 100% a misplaced letter would be under the snapshot tolerance.
 */
async function frameSelectedText(
  mainPage: MainPage,
  designPanelPage: DesignPanelPage,
) {
  await mainPage.zoomToFitSelected();
  await designPanelPage.deselectAndWaitForMeasuresHidden();
  await mainPage.movePointerToViewportBottomRight();
}

textOnPathTest.beforeEach(async ({ mainPage, layersTab }) => {
  await mainPage.createDefaultTextLayerByCoordinates(400, 300);
  await layersTab.selectLayer(TEXT);
});

textOnPathTest(
  'Put a text on a path, edit the path and keep it after a reload',
  async ({ mainPage, pathEditorPage, layersTab, designTab, designPanelPage }) => {
    const overlay = pathEditorPage.overlayComp;
    let nodes: Point[];

    await textOnPathTest.step('Put the text on a path', async () => {
      await designTab.textPath.checkTextIsOnPath(false);
      await designTab.textPath.putOnPath();
      await overlay.isVisible();
      await overlay.checkNodeCount(2);
    });

    await textOnPathTest.step('Move the end of the path', async () => {
      const { right } = await overlay.getNodesBySide();
      nodes = await overlay.moveNode(right, { x: 150, y: 60 });
      await pathEditorPage.exitPathEditing();
    });

    await textOnPathTest.step('Verify the text is on the path', async () => {
      await layersTab.checkLayerRowIsVisible(TEXT);
      await designTab.textPath.checkTextIsOnPath();
      await designTab.textPath.checkFollowOptionsAreVisible();
    });

    await textOnPathTest.step('Reload the file', async () => {
      await mainPage.waitForChangeIsSaved();
      await mainPage.reloadPage();
      await layersTab.selectLayer(TEXT);
    });

    await textOnPathTest.step('Verify the edited path is kept', async () => {
      await designTab.textPath.checkTextIsOnPath();
      await designTab.textPath.editPath();
      await overlay.isVisible();
      await overlay.checkNodes(nodes);
      await pathEditorPage.exitPathEditing();
    });

    await textOnPathTest.step(
      'Verify the text is drawn along the edited path',
      async () => {
        await frameSelectedText(mainPage, designPanelPage);
        await expect(mainPage.viewport).toHaveScreenshot('text-on-edited-path.png', {
          mask: mainPage.maskViewport({ useRulers: true }),
        });
      },
    );
  },
);

textOnPathTest(
  'Attach a text to a shape, undo it and detach it',
  async ({ mainPage, workspacePage, layersTab, designTab, designPanelPage }) => {
    await textOnPathTest.step('Setup: draw an ellipse', async () => {
      await mainPage.createDefaultEllipseByCoordinates(700, 500);
      await layersTab.checkLayerRowIsVisible('Ellipse');
    });

    await textOnPathTest.step('Attach the text to the ellipse', async () => {
      await layersTab.selectLayer('Ellipse');
      await layersTab.addLayerToSelection(TEXT);
      await layersTab.openLayerContextMenu(TEXT);
      await workspacePage.contextMenu.clickItem('Attach text to path');
    });

    await textOnPathTest.step('Verify the text takes the ellipse', async () => {
      await layersTab.checkLayerRowIsVisible('Ellipse', false);
      await layersTab.checkLayerWithNameIsSelected(TEXT);
      await designTab.textPath.checkTextIsOnPath();
    });

    await textOnPathTest.step(
      'Verify the text is drawn around the ellipse',
      async () => {
        await frameSelectedText(mainPage, designPanelPage);
        await expect(mainPage.viewport).toHaveScreenshot('text-on-ellipse.png', {
          mask: mainPage.maskViewport({ useRulers: true }),
        });
      },
    );

    await textOnPathTest.step('Undo brings the ellipse back', async () => {
      await mainPage.clickShortcutCtrlZ();
      await layersTab.checkLayerRowIsVisible('Ellipse');
      await layersTab.selectLayer(TEXT);
      await designTab.textPath.checkTextIsOnPath(false);
    });

    await textOnPathTest.step('Redo attaches the text again', async () => {
      await mainPage.clickShortcutCtrlShiftZ();
      await layersTab.checkLayerRowIsVisible('Ellipse', false);
      await layersTab.selectLayer(TEXT);
      await designTab.textPath.checkTextIsOnPath();
    });

    await textOnPathTest.step('Detach the text', async () => {
      await designTab.textPath.detach();
    });

    await textOnPathTest.step(
      'Verify the text is flat and its path is a layer',
      async () => {
        await layersTab.checkLayerRowIsVisible('Path');
        await layersTab.selectLayer(TEXT);
        await designTab.textPath.checkTextIsOnPath(false);
      },
    );
  },
);

textOnPathTest(
  'Flip a text to the other side of its path and back',
  async ({ mainPage, workspacePage, layersTab, designTab, designPanelPage }) => {
    await textOnPathTest.step('Setup: attach the text to an ellipse', async () => {
      await mainPage.createDefaultEllipseByCoordinates(700, 500);
      await layersTab.checkLayerRowIsVisible('Ellipse');
      await layersTab.selectLayer('Ellipse');
      await layersTab.addLayerToSelection(TEXT);
      await layersTab.openLayerContextMenu(TEXT);
      await workspacePage.contextMenu.clickItem('Attach text to path');
      await designTab.textPath.checkFlipSideIsPressed(false);
    });

    await textOnPathTest.step('Flip the text', async () => {
      await designTab.textPath.toggleFlipSide();
      await designTab.textPath.checkFlipSideIsPressed();
    });

    await textOnPathTest.step(
      'Verify the text is drawn inside the ellipse outline',
      async () => {
        await frameSelectedText(mainPage, designPanelPage);
        await expect(mainPage.viewport).toHaveScreenshot(
          'text-flipped-on-ellipse.png',
          {
            mask: mainPage.maskViewport({ useRulers: true }),
          },
        );
      },
    );

    await textOnPathTest.step('Flip the text back', async () => {
      await layersTab.selectLayer(TEXT);
      await designTab.textPath.toggleFlipSide();
      await designTab.textPath.checkFlipSideIsPressed(false);
    });

    await textOnPathTest.step(
      'Verify the text is drawn as before the flip',
      async () => {
        await frameSelectedText(mainPage, designPanelPage);
        await expect(mainPage.viewport).toHaveScreenshot('text-on-ellipse.png', {
          mask: mainPage.maskViewport({ useRulers: true }),
        });
      },
    );
  },
);

textOnPathTest(
  'Fill a shape with text',
  async ({ mainPage, workspacePage, layersTab, designTab, designPanelPage }) => {
    await textOnPathTest.step('Setup: draw an ellipse', async () => {
      await mainPage.createDefaultEllipseByCoordinates(700, 500);
      await layersTab.checkLayerRowIsVisible('Ellipse');
    });

    await textOnPathTest.step('Fill the ellipse with the text', async () => {
      await layersTab.selectLayer('Ellipse');
      await layersTab.addLayerToSelection(TEXT);
      await layersTab.openLayerContextMenu(TEXT);
      await workspacePage.contextMenu.clickItem('Fill shape with text');
    });

    await textOnPathTest.step('Verify the text fills the ellipse', async () => {
      await layersTab.checkLayerRowIsVisible('Ellipse', false);
      await designTab.textPath.checkTextIsOnPath();
      await designTab.textPath.checkFollowOptionsAreVisible(false);
    });

    await textOnPathTest.step(
      'Verify the text is drawn inside the ellipse',
      async () => {
        await frameSelectedText(mainPage, designPanelPage);
        await expect(mainPage.viewport).toHaveScreenshot(
          'text-filling-ellipse.png',
          {
            mask: mainPage.maskViewport({ useRulers: true }),
          },
        );
      },
    );
  },
);

textOnPathTest(
  'Distort a text by moving a corner',
  async ({ mainPage, pathEditorPage, designTab, designPanelPage }) => {
    const overlay = pathEditorPage.overlayComp;

    await textOnPathTest.step('Distort the text', async () => {
      await designTab.textPath.distort();
      await overlay.isVisible();
      await overlay.checkNodeCount(4);
    });

    await textOnPathTest.step('Move the top left corner', async () => {
      await overlay.moveNode(await overlay.getTopLeftNode(), { x: -60, y: -80 });
      await pathEditorPage.exitPathEditing();
    });

    await textOnPathTest.step('Verify the text is distorted', async () => {
      await designTab.textPath.checkTextIsOnPath();
      await designTab.textPath.checkFollowOptionsAreVisible(false);
    });

    await textOnPathTest.step('Verify the text is drawn distorted', async () => {
      await frameSelectedText(mainPage, designPanelPage);
      await expect(mainPage.viewport).toHaveScreenshot('text-distorted.png', {
        mask: mainPage.maskViewport({ useRulers: true }),
      });
    });
  },
);

textOnPathTest(
  'Change the path options and keep them after a reload',
  async ({ mainPage, pathEditorPage, layersTab, designTab }) => {
    await textOnPathTest.step('Setup: put the text on a path', async () => {
      await designTab.textPath.putOnPath();
      await pathEditorPage.overlayComp.isVisible();
      await pathEditorPage.exitPathEditing();
    });

    await textOnPathTest.step('Show and hide the path', async () => {
      await designTab.textPath.toggleShowPath();
      await designTab.textPath.checkPathGuideIsVisible();
      await designTab.textPath.toggleShowPath();
      await designTab.textPath.checkPathGuideIsVisible(false);
    });

    await textOnPathTest.step('Flip the text and change its start', async () => {
      await designTab.textPath.checkFlipSideIsPressed(false);
      await designTab.textPath.toggleFlipSide();
      await designTab.textPath.checkFlipSideIsPressed();
      await designTab.textPath.setStartOffset('25');
      await designTab.textPath.checkStartOffsetHasValue('25');
    });

    await textOnPathTest.step('Reload the file', async () => {
      await mainPage.waitForChangeIsSaved();
      await mainPage.reloadPage();
      await layersTab.selectLayer(TEXT);
    });

    await textOnPathTest.step('Verify the options are kept', async () => {
      await designTab.textPath.checkFlipSideIsPressed();
      await designTab.textPath.checkStartOffsetHasValue('25');
    });
  },
);
