import { WorkspacePage } from '@pages/workspace/workspace-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

demoAccountFileTest(
  qase([2847], 'Add drag-to-change for Number input (right sidebar)'),
  async ({ page, mainPage }) => {
    const { designTab } = new WorkspacePage(page).rightSidebar;

    await demoAccountFileTest.step(
      'Create a 100x100 rectangle: the W icon shows the drag cursor',
      async () => {
        await mainPage.createDefaultRectangleByCoordinates(300, 300);
        await designTab.checkNumberInputValue('Width', 100);
        await designTab.checkNumberInputDragCursor('Width');
      },
    );

    await demoAccountFileTest.step(
      'Drag right and then left: the width goes up and down 1 per pixel',
      async () => {
        await designTab.dragNumberInput('Width', 20);
        await designTab.checkNumberInputValue('Width', 120);
        await designTab.dragNumberInput('Width', -10);
        await designTab.checkNumberInputValue('Width', 110);
      },
    );

    await demoAccountFileTest.step(
      'Drag with Shift (10x faster) and with Ctrl (0.1x finer)',
      async () => {
        await designTab.dragNumberInput('Width', 5, 'Shift');
        await designTab.checkNumberInputValue('Width', 160);
        await designTab.dragNumberInput('Width', 20, 'Control');
        await designTab.checkNumberInputValue('Width', 162);
      },
    );

    await demoAccountFileTest.step(
      'Click the input without moving: it gets focus for typing',
      async () => {
        await designTab.checkNumberInputFocusedOnClick('Width');
      },
    );

    await demoAccountFileTest.step(
      'Drag other inputs: X axis, Rotation and Opacity change too',
      async () => {
        await designTab.dragNumberInput('X axis', 30);
        await designTab.checkNumberInputValue('X axis', 280);
        await designTab.dragNumberInput('Rotation', 15);
        await designTab.checkNumberInputValue('Rotation', 15);
        await designTab.dragNumberInput('Opacity', -10);
        await designTab.checkNumberInputValue('Opacity', 90);
      },
    );
  },
);
