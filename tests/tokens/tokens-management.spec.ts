import { MainToken } from '@pages/workspace/tokens/token-components/main-tokens-component';
import { TokenClass } from '@pages/workspace/tokens/token-components/tokens-base-component';
import { TokensPage } from '@pages/workspace/tokens/tokens-base-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { demoAccountFileTest } from 'fixtures';
import { qase } from 'playwright-qase-reporter/playwright';

let tokensPage: TokensPage;
let workspacePage: WorkspacePage;

demoAccountFileTest.beforeEach(async ({ page, mainPage }) => {
  tokensPage = new TokensPage(page);
  workspacePage = new WorkspacePage(page);
  await mainPage.clickMoveButton();
});

demoAccountFileTest(
  qase(
    [2224],
    'Apply 2 different kind of tokens overriding the same shape property',
  ),
  async ({ mainPage }) => {
    const sizingToken = {
      class: TokenClass.Sizing,
      name: 'sizing',
      value: '200',
    } satisfies MainToken<TokenClass>;
    const dimensionToken = {
      class: TokenClass.Dimension,
      name: 'dimension',
      value: '100',
    } satisfies MainToken<TokenClass>;

    await demoAccountFileTest.step(
      `Create ellipse, "${dimensionToken.name}" and "${sizingToken.name}" tokens`,
      async () => {
        await mainPage.createDefaultEllipseByCoordinates(100, 200);
        await tokensPage.clickTokensTab();
        await tokensPage.tokensComp.createTokenViaAddButtonAndSave(dimensionToken);
        await tokensPage.tokensComp.isTokenVisibleWithName(dimensionToken.name);
        await tokensPage.tokensComp.createTokenViaAddButtonAndSave(sizingToken);
        await tokensPage.tokensComp.isTokenVisibleWithName(sizingToken.name);
      },
    );

    await demoAccountFileTest.step(
      `Apply "${sizingToken.name}" token and verify SizeAll menu is selected`,
      async () => {
        await tokensPage.tokensComp.clickOnTokenWithName(sizingToken.name);
        await workspacePage.rightSidebar.designTab.measures.checkSizeWidth(
          sizingToken.value,
        );
        await workspacePage.rightSidebar.designTab.measures.checkSizeHeight(
          sizingToken.value,
        );
        await tokensPage.tokensComp.isTokenAppliedWithName(sizingToken.name);
        await tokensPage.tokensComp.isTokenAppliedWithName(
          dimensionToken.name,
          false,
        );
        await tokensPage.tokensComp.isAllMenuItemWithSectionNameSelected(
          sizingToken.name,
          'Size',
        );
        await mainPage.clickBoardOnCanvas();
      },
    );

    await demoAccountFileTest.step(
      `Apply "${dimensionToken.name}" token and verify all Sizing submenu items are selected`,
      async () => {
        await tokensPage.tokensComp.clickOnTokenWithName(dimensionToken.name);
        await workspacePage.rightSidebar.designTab.measures.checkSizeWidth(
          dimensionToken.value,
        );
        await workspacePage.rightSidebar.designTab.measures.checkSizeHeight(
          dimensionToken.value,
        );
        await tokensPage.tokensComp.isTokenAppliedWithName(dimensionToken.name);
        await tokensPage.tokensComp.isTokenAppliedWithName(sizingToken.name, false);
        await tokensPage.tokensComp.isAllSubMenuItemWithSectionNameSelected(
          dimensionToken.name,
          'Sizing',
          'Size',
        );
        await mainPage.clickBoardOnCanvas();
      },
    );

    await demoAccountFileTest.step(
      `Apply "${sizingToken.name}" to Height only and verify both tokens are applied with correct values`,
      async () => {
        await tokensPage.tokensComp.selectMenuItem(sizingToken.name, 'Height');
        await tokensPage.tokensComp.isTokenAppliedWithName(dimensionToken.name);
        await tokensPage.tokensComp.isTokenAppliedWithName(sizingToken.name);
        await workspacePage.rightSidebar.designTab.measures.checkSizeWidth(
          dimensionToken.value,
        );
        await workspacePage.rightSidebar.designTab.measures.checkSizeHeight(
          sizingToken.value,
        );
        await tokensPage.tokensComp.isMenuItemWithNameSelected(
          sizingToken.name,
          'Height',
        );
        await mainPage.clickBoardOnCanvas();
        await tokensPage.tokensComp.isSubMenuItemWithNameSelected(
          dimensionToken.name,
          'Sizing',
          'Width',
        );
        await mainPage.clickBoardOnCanvas();
      },
    );
  },
);
