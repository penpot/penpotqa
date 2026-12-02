import { WorkspacePage } from '@pages/workspace/workspace-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let workspacePage: WorkspacePage;

demoAccountFileTest.use({ renderer: 'svg' });

demoAccountFileTest.beforeEach(async ({ page }) => {
  workspacePage = new WorkspacePage(page);
});

demoAccountFileTest(
  qase(
    [2795, 2796],
    'Toggle the renderer to WebGL and back to legacy SVG from the Workspace menu, and verify the immediate switch',
  ),
  async () => {
    const { mainMenu } = workspacePage.leftSidebar;

    await demoAccountFileTest.step(
      'Setup: the open file is drawn with the legacy SVG renderer',
      async () => {
        await workspacePage.checkActiveRenderer(false);
      },
    );

    await demoAccountFileTest.step(
      '(2795) Toggle renderer to WebGL from Workspace menu and verify immediate switch',
      async () => {
        await demoAccountFileTest.step(
          'Main menu > Preferences offers to enable WebGL rendering',
          async () => {
            await mainMenu.clickMainMenuButton();
            await mainMenu.hoverPreferencesMainMenuItem();
            await mainMenu.checkWebglRenderingMenuSubItem('Enable');
          },
        );

        await demoAccountFileTest.step(
          'Select "Enable WebGL rendering (beta)": the file is drawn with WebGL',
          async () => {
            await mainMenu.clickWebglRenderingMenuSubItem();
            await workspacePage.checkActiveRenderer(true);
          },
        );
      },
    );

    await demoAccountFileTest.step(
      '(2796) Toggle renderer to legacy SVG from Workspace menu and verify immediate switch',
      async () => {
        await demoAccountFileTest.step(
          'Main menu > Preferences offers to disable WebGL rendering',
          async () => {
            await mainMenu.clickMainMenuButton();
            await mainMenu.hoverPreferencesMainMenuItem();
            await mainMenu.checkWebglRenderingMenuSubItem('Disable');
          },
        );

        await demoAccountFileTest.step(
          'Select "Disable WebGL rendering (beta)": the file is drawn with legacy SVG',
          async () => {
            await mainMenu.clickWebglRenderingMenuSubItem();
            await workspacePage.checkActiveRenderer(false);
          },
        );
      },
    );
  },
);
