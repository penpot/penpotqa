import { expect } from '@playwright/test';
import { qase } from 'playwright-qase-reporter/playwright';
import { demoAccountFileTest } from 'fixtures';
import { TokensPage } from '@pages/workspace/tokens/tokens-base-page';
import { MainToken } from '@pages/workspace/tokens/token-components/main-tokens-component';
import {
  TokenClass,
  buildTokenPath,
} from '@pages/workspace/tokens/token-components/tokens-base-component';

let tokensPage: TokensPage;

demoAccountFileTest.beforeEach(async ({ page, mainPage }) => {
  tokensPage = new TokensPage(page);
  await mainPage.clickMoveButton();
});

demoAccountFileTest.describe(() => {
  demoAccountFileTest(
    qase([2728], 'Display token pill for single-segment token name'),
    async () => {
      const singleSegmentToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'big',
        value: '10',
      };

      await demoAccountFileTest.step('Open Tokens panel', async () => {
        await tokensPage.clickTokensTab();
      });

      await demoAccountFileTest.step(
        `Create a token with single-segment name "${singleSegmentToken.name}"`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter(
            singleSegmentToken,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify token pill "${singleSegmentToken.name}" is visible with no nested group segments`,
        async () => {
          await tokensPage.tokensComp.isTokenVisibleWithName(
            singleSegmentToken.name,
          );
          await tokensPage.tokensComp.isTokenSingleSegment(singleSegmentToken.name);
        },
      );

      await demoAccountFileTest.step(
        `Open context menu on "${singleSegmentToken.name}" and verify Edit, Duplicate, Delete actions are visible`,
        async () => {
          await tokensPage.tokensComp.rightClickOnTokenWithName(
            singleSegmentToken.name,
          );
          await expect(tokensPage.tokensComp.editTokenMenuItem).toBeVisible();
          await expect(tokensPage.tokensComp.duplicateTokenMenuItem).toBeVisible();
          await expect(tokensPage.tokensComp.deleteTokenMenuItem).toBeVisible();
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2730],
      'Tokens with the same path are displayed under the same nested group path',
    ),
    async () => {
      const primarySmallToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'small',
        value: '4',
        parent: { name: 'primary' },
      };
      const primaryBigToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'big',
        value: '16',
        parent: primarySmallToken.parent,
      };

      const primarySmallFullPath = buildTokenPath(
        primarySmallToken.name,
        primarySmallToken.parent,
      );
      const primaryBigFullPath = buildTokenPath(
        primaryBigToken.name,
        primaryBigToken.parent,
      );
      await demoAccountFileTest.step('Open Tokens panel', async () => {
        await tokensPage.clickTokensTab();
      });

      await demoAccountFileTest.step(
        `Create first token with path name "${primarySmallFullPath}"`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter({
            ...primarySmallToken,
            name: primarySmallFullPath,
          });
        },
      );

      await demoAccountFileTest.step(
        `Verify group "${primarySmallToken.parent!.name}" is visible and pill "${primarySmallFullPath}" appears under it`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupVisible(primarySmallToken.parent!);
          await tokensPage.tokensComp.isTokenVisibleInGroup(
            primarySmallToken.parent!,
            primarySmallFullPath,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            primarySmallToken.parent!,
            primarySmallToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Create second token with path name "${primaryBigFullPath}"`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter({
            ...primaryBigToken,
            name: primaryBigFullPath,
          });
        },
      );

      await demoAccountFileTest.step(
        `Verify "${primarySmallToken.parent!.name}" group contains both "${primarySmallFullPath}" and "${primaryBigFullPath}" token pills`,
        async () => {
          await tokensPage.tokensComp.isTokenVisibleInGroup(
            primarySmallToken.parent!,
            primarySmallFullPath,
          );
          await tokensPage.tokensComp.isTokenVisibleInGroup(
            primarySmallToken.parent!,
            primaryBigFullPath,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            primarySmallToken.parent!,
            primarySmallToken.name,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            primarySmallToken.parent!,
            primaryBigToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify only one "${primarySmallToken.parent!.name}" group exists in the UI`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupCount(
            primarySmallToken.parent!,
            1,
          );
        },
      );

      await demoAccountFileTest.step(
        'Verify the Border Radius section shows both tokens in order',
        async () => {
          await tokensPage.tokensComp.checkTokenSectionHasCount(
            TokenClass.BorderRadius,
            2,
          );
          await tokensPage.tokensComp.isTokenGroupExpanded(
            primarySmallToken.parent!,
          );
          await tokensPage.tokensComp.checkTokenOrderInGroup(
            primarySmallToken.parent!,
            [primaryBigToken.name, primarySmallToken.name],
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2735],
      'Editing token path moves token to an existing group path and unfolds the new path',
    ),
    async ({ mainPage }) => {
      const foundationBigToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'big',
        value: '16',
        parent: { name: 'foundation' },
      };
      const primarySmallToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'small',
        value: '4',
        parent: { name: 'primary' },
      };
      const foundationBigFullPath = buildTokenPath(
        foundationBigToken.name,
        foundationBigToken.parent,
      );
      const primarySmallFullPath = buildTokenPath(
        primarySmallToken.name,
        primarySmallToken.parent,
      );
      const renamedTokenName = buildTokenPath(
        primarySmallToken.name,
        foundationBigToken.parent,
      );

      await demoAccountFileTest.step('Open Tokens panel', async () => {
        await tokensPage.clickTokensTab();
      });

      await demoAccountFileTest.step(
        `Create token "${foundationBigFullPath}" to ensure the "${foundationBigToken.parent!.name}" group exists`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter({
            ...foundationBigToken,
            name: foundationBigFullPath,
          });
        },
      );

      await demoAccountFileTest.step(
        `Verify "${foundationBigToken.parent!.name}" group exists and contains "${foundationBigToken.name}" token pill`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupVisible(
            foundationBigToken.parent!,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            foundationBigToken.parent!,
            foundationBigToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Create token "${primarySmallFullPath}" under a different path`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter({
            ...primarySmallToken,
            name: primarySmallFullPath,
          });
        },
      );

      await demoAccountFileTest.step(
        `Collapse the "${foundationBigToken.parent!.name}" group to simulate a previously collapsed destination`,
        async () => {
          await tokensPage.tokensComp.clickOnTokenGroup(foundationBigToken.parent!);
          await tokensPage.tokensComp.isTokenGroupExpanded(
            foundationBigToken.parent!,
            false,
          );
        },
      );

      await demoAccountFileTest.step(
        `Edit "${primarySmallFullPath}" and rename it to "${renamedTokenName}"`,
        async () => {
          await tokensPage.tokensComp.clickEditToken({
            ...primarySmallToken,
            name: primarySmallFullPath,
          });
          await tokensPage.tokensComp.tokenNameInput.fill(renamedTokenName);
          await tokensPage.tokensComp.baseComp.modalSaveButton.click();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        `Verify "${foundationBigToken.parent!.name}" group is automatically expanded after saving`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupExpanded(
            foundationBigToken.parent!,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify "${primarySmallToken.name}" token pill is visible under the "${foundationBigToken.parent!.name}" group without manual expansion`,
        async () => {
          await tokensPage.tokensComp.isTokenVisibleInGroup(
            foundationBigToken.parent!,
            renamedTokenName,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            foundationBigToken.parent!,
            primarySmallToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify "${primarySmallToken.parent!.name}" group is removed from the DOM after moving its only token out`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupCount(
            primarySmallToken.parent!,
            0,
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2736],
      'Editing token path creates missing groups in UI and moves token accordingly',
    ),
    async ({ mainPage }) => {
      const primaryBigToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'primary.big',
        value: '16',
        parent: { name: 'primary' },
      };
      const renamedToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'big',
        value: '16',
        parent: {
          name: 'subgroup',
          parent: { name: 'newgroup' },
        },
      };
      const renamedTokenFullPath = buildTokenPath(
        renamedToken.name,
        renamedToken.parent,
      );
      const subGroup = renamedToken.parent!;
      const newGroup = subGroup.parent!;

      await demoAccountFileTest.step('Open Tokens panel', async () => {
        await tokensPage.clickTokensTab();
      });

      await demoAccountFileTest.step(
        `Create a token named "${primaryBigToken.name}"`,
        async () => {
          await tokensPage.tokensComp.createTokenViaAddButtonAndEnter(
            primaryBigToken,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify "${primaryBigToken.parent!.name}" group exists and contains "${renamedToken.name}" token pill`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupVisible(primaryBigToken.parent!);
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            primaryBigToken.parent!,
            renamedToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Edit "${primaryBigToken.name}" and rename it to "${renamedTokenFullPath}"`,
        async () => {
          await tokensPage.tokensComp.clickEditToken(primaryBigToken);
          await tokensPage.tokensComp.tokenNameInput.fill(renamedTokenFullPath);
          await tokensPage.tokensComp.baseComp.modalSaveButton.click();
          await mainPage.waitForChangeIsSaved();
        },
      );

      await demoAccountFileTest.step(
        `Verify new groups "${newGroup.name}" and "${subGroup.name}" are created and automatically unfolded`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupVisible(newGroup);
          await tokensPage.tokensComp.isTokenGroupExpanded(newGroup);
          await tokensPage.tokensComp.isTokenGroupVisible(subGroup);
          await tokensPage.tokensComp.isTokenGroupExpanded(subGroup);
        },
      );

      await demoAccountFileTest.step(
        `Verify token pill "${renamedToken.name}" is visible under "${subGroup.name}" group`,
        async () => {
          await tokensPage.tokensComp.isTokenVisibleInGroup(
            subGroup,
            renamedTokenFullPath,
          );
          await tokensPage.tokensComp.isLastSegmentVisibleInGroup(
            subGroup,
            renamedToken.name,
          );
        },
      );

      await demoAccountFileTest.step(
        `Verify "${primaryBigToken.parent!.name}" group is removed from the DOM after moving its only token out`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupCount(primaryBigToken.parent!, 0);
        },
      );
    },
  );

  demoAccountFileTest(
    qase(
      [2741],
      'Error handling: Prevent creating token with empty name or invalid path format',
    ),
    async () => {
      const tokenValue = '8';
      const primaryGroup = { name: 'primary' };
      const emptyNameToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: '',
        value: tokenValue,
      };
      const doubleDotToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: 'primary..big',
        value: tokenValue,
      };
      const leadingTrailingDotToken: MainToken<TokenClass> = {
        class: TokenClass.BorderRadius,
        name: '.primary.big.',
        value: tokenValue,
      };

      await demoAccountFileTest.step('Open Tokens panel', async () => {
        await tokensPage.clickTokensTab();
      });

      await demoAccountFileTest.step(
        `Attempt to create a token with an empty name "${emptyNameToken.name}" and verify Save button is disabled`,
        async () => {
          await tokensPage.tokensComp.clickOnAddTokenAndFillData(emptyNameToken);
          await tokensPage.tokensComp.isSaveButtonDisabled();
          await tokensPage.tokensComp.baseComp.clickOnCancelButton();
          await tokensPage.tokensComp.isCreateTokenModalClosed();
        },
      );

      await demoAccountFileTest.step(
        `Attempt to create a token with a malformed path "${doubleDotToken.name}" and verify Save button is disabled`,
        async () => {
          await tokensPage.tokensComp.clickOnAddTokenAndFillData(doubleDotToken);
          await tokensPage.tokensComp.isSaveButtonDisabled();
          await tokensPage.tokensComp.baseComp.clickOnCancelButton();
          await tokensPage.tokensComp.isCreateTokenModalClosed();
        },
      );

      await demoAccountFileTest.step(
        `Verify no "${primaryGroup.name}" group is created after the double-dot path attempt`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupCount(primaryGroup, 0);
        },
      );

      await demoAccountFileTest.step(
        `Attempt to create a token with leading/trailing separators "${leadingTrailingDotToken.name}" and verify Save button is disabled`,
        async () => {
          await tokensPage.tokensComp.clickOnAddTokenAndFillData(
            leadingTrailingDotToken,
          );
          await tokensPage.tokensComp.isSaveButtonDisabled();
          await tokensPage.tokensComp.baseComp.clickOnCancelButton();
          await tokensPage.tokensComp.isCreateTokenModalClosed();
        },
      );

      await demoAccountFileTest.step(
        `Verify no "${primaryGroup.name}" group is created after the leading/trailing separator attempt`,
        async () => {
          await tokensPage.tokensComp.isTokenGroupCount(primaryGroup, 0);
        },
      );
    },
  );
});
