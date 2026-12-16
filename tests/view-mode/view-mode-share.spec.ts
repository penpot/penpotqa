import { ProfileMenuComponent } from '@pages/components/profile-menu-component';
import { ViewModePage } from '@pages/view-mode/view-mode-page';
import { CommentsPanelPage } from '@pages/workspace/comments-panel-page';
import { InspectPanelPage } from '@pages/workspace/inspect-panel-page';
import { LayersPanelPage } from '@pages/workspace/layers-panel-page';
import { WorkspacePage } from '@pages/workspace/workspace-page';
import { expect, Page } from '@playwright/test';
import { demoAccountFileTest, demoTeamWithInviteeTest } from 'fixtures';
import { InvitationRole } from 'helpers/teams/invitation-role';
import { openTeamFile } from 'helpers/teams/open-team-file';
import { qase } from 'playwright-qase-reporter/playwright';

const defaultNameBoard = 'Board';

let viewModePage: ViewModePage;
let profileMenu: ProfileMenuComponent;
let layersPanelPage: LayersPanelPage;

demoAccountFileTest.describe(() => {
  demoAccountFileTest.beforeEach(async ({ page }) => {
    profileMenu = new ProfileMenuComponent(page);
    layersPanelPage = new LayersPanelPage(page);
    await demoAccountFileTest.slow();
  });

  demoAccountFileTest(
    qase([694], 'Share prototype - destroy link'),
    async ({ page, mainPage, workspacePage }) => {
      let shareLink: string;

      await demoAccountFileTest.step('Create board and open view mode', async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        viewModePage = await workspacePage.openViewMode();
      });

      await demoAccountFileTest.step('Get and copy the share link', async () => {
        await viewModePage.viewerHeader.openShareDialog();
        shareLink = await viewModePage.shareDialog.getLink();
        await viewModePage.shareDialog.copyLink();
        await viewModePage.isSuccessMessageDisplayed('Link copied successfully');
        await viewModePage.shareDialog.checkLinkIsCreated(true);
      });

      await demoAccountFileTest.step('Destroy the share link', async () => {
        await viewModePage.shareDialog.destroyLink();
        await viewModePage.shareDialog.checkLinkIsCreated(false);
      });

      await demoAccountFileTest.step(
        'Log out and verify the destroyed link is no longer accessible',
        async () => {
          await mainPage.clickPencilBoxButton();
          await profileMenu.logout();
          await page.goto(shareLink);
          viewModePage = new ViewModePage(page);
          await viewModePage.checkViewerIsVisible(false);
          await viewModePage.checkLoginDialogIsVisible();
          await expect(viewModePage.loginDialog).toHaveScreenshot(
            'shared-error-image.png',
          );
        },
      );
    },
  );

  demoAccountFileTest(
    qase([696], 'Share prototype - manage permissions ("Can comment")'),
    async ({ mainPage, secondUserPage, workspacePage }) => {
      let shareLink: string;
      let newPage: Page;

      await demoAccountFileTest.step('Create board and open view mode', async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        viewModePage = await workspacePage.openViewMode();
        newPage = viewModePage.page;
      });

      await demoAccountFileTest.step(
        'Set "Can comment" permission for all users and get the share link',
        async () => {
          await viewModePage.viewerHeader.openShareDialog();
          await viewModePage.shareDialog.openPermissions();
          await viewModePage.shareDialog.setCommentPermission('All Penpot users');
          shareLink = await viewModePage.shareDialog.getLink();
          await viewModePage.shareDialog.copyLink();
          await viewModePage.isSuccessMessageDisplayed('Link copied successfully');
          await viewModePage.waitSuccessMessageHidden();
          await viewModePage.shareDialog.checkLinkIsCreated(true);
          await viewModePage.shareDialog.checkSharedPagesAre({ 'Page 1': true });
          await viewModePage.shareDialog.checkPermissionsAre({
            comment: 'All Penpot users',
            inspect: 'Only team members',
          });
          await expect(viewModePage.shareDialog.root).toHaveScreenshot(
            'view-mode-share-window-all-users-comment-image.png',
            { mask: [viewModePage.shareDialog.linkField] },
          );
          await newPage.close();
        },
      );

      await demoAccountFileTest.step(
        'Open the shared link as a second user',
        async () => {
          await secondUserPage.goto(shareLink, { waitUntil: 'networkidle' });
          viewModePage = new ViewModePage(secondUserPage);
          await viewModePage.waitForLoaded();
          await viewModePage.checkViewerIsVisible();
        },
      );

      await demoAccountFileTest.step('Open comments panel and verify', async () => {
        await viewModePage.viewerHeader.openSection('Comments');
        await viewModePage.viewerHeader.checkSectionIsSelected('Comments');
        await viewModePage.viewerHeader.checkAvailableSectionsAre([
          'Interactions',
          'Comments',
        ]);
        await viewModePage.viewerHeader.checkEditAndShareAreVisible(false);
        await viewModePage.checkCurrentBoardIs({
          name: defaultNameBoard,
          index: 1,
          total: 1,
        });
        await expect(viewModePage.layout).toHaveScreenshot(
          'view-mode-shared-comments-image.png',
        );
      });
    },
  );

  demoAccountFileTest(
    qase([697], 'Share prototype - manage permissions ("Can inspect code")'),
    async ({ mainPage, secondUserPage, workspacePage }) => {
      let shareLink: string;
      let newPage: Page;

      await demoAccountFileTest.step('Create board and open view mode', async () => {
        await mainPage.createDefaultBoardByCoordinates(300, 300);
        await layersPanelPage.isNumLayerNameVisible(defaultNameBoard, 1);
        viewModePage = await workspacePage.openViewMode();
        newPage = viewModePage.page;
      });

      await demoAccountFileTest.step(
        'Set "Can inspect code" permission for all users and get the share link',
        async () => {
          await viewModePage.viewerHeader.openShareDialog();
          await viewModePage.shareDialog.openPermissions();
          await viewModePage.shareDialog.setInspectPermission('All Penpot users');
          shareLink = await viewModePage.shareDialog.getLink();
          await viewModePage.shareDialog.copyLink();
          await viewModePage.isSuccessMessageDisplayed('Link copied successfully');
          await viewModePage.waitSuccessMessageHidden();
          await viewModePage.shareDialog.checkLinkIsCreated(true);
          await viewModePage.shareDialog.checkSharedPagesAre({ 'Page 1': true });
          await viewModePage.shareDialog.checkPermissionsAre({
            comment: 'Only team members',
            inspect: 'All Penpot users',
          });
          await expect(viewModePage.shareDialog.root).toHaveScreenshot(
            'view-mode-share-window-all-users-inspect-image.png',
            { mask: [viewModePage.shareDialog.linkField] },
          );
          await newPage.close();
        },
      );

      await demoAccountFileTest.step(
        'Open the shared link as a second user',
        async () => {
          await secondUserPage.goto(shareLink, { waitUntil: 'networkidle' });
          viewModePage = new ViewModePage(secondUserPage);
          await viewModePage.waitForLoaded();
          await viewModePage.checkViewerIsVisible();
        },
      );

      await demoAccountFileTest.step(
        'Open Inspect tab code and verify',
        async () => {
          const inspectPanelPage = new InspectPanelPage(secondUserPage);
          await viewModePage.viewerHeader.openSection('Inspect');
          await inspectPanelPage.openCodeTab();
          await secondUserPage.waitForTimeout(200);
          await viewModePage.viewerHeader.checkAvailableSectionsAre([
            'Interactions',
            'Inspect',
          ]);
          await viewModePage.viewerHeader.checkEditAndShareAreVisible(false);
          await viewModePage.inspectTab.checkInspectSidebarIsVisible();
          await viewModePage.inspectTab.checkLayerInfo(defaultNameBoard, 'Board');
          await viewModePage.inspectTab.checkSelectedViews('HEX', 'Code');
          await expect(viewModePage.layout).toHaveScreenshot(
            'view-mode-shared-code-image.png',
            {
              mask: [inspectPanelPage.codeHtmlStrings],
            },
          );
        },
      );
    },
  );
});

demoTeamWithInviteeTest.describe(() => {
  let ownerWorkspacePage: WorkspacePage;

  demoTeamWithInviteeTest.use({ inviteeRole: InvitationRole.Admin });

  demoTeamWithInviteeTest.beforeEach(async ({ page }) => {
    ownerWorkspacePage = new WorkspacePage(page);
  });

  demoTeamWithInviteeTest(
    qase([702], 'Comments dropdown (All and Only your comments)'),
    async ({ page, mainPage, invitee, team }) => {
      demoTeamWithInviteeTest.slow();
      let secondPage: Page;
      let adminViewModePage: ViewModePage;
      let adminComments: CommentsPanelPage;

      await demoTeamWithInviteeTest.step(
        'Post a comment as the owner in view mode',
        async () => {
          await mainPage.createDefaultBoardByCoordinates(300, 300);
          await new LayersPanelPage(page).isNumLayerNameVisible(defaultNameBoard, 1);
          const ownerViewModePage = await ownerWorkspacePage.openViewMode();
          await ownerViewModePage.viewerHeader.openSection('Comments');
          await ownerViewModePage.clickCommentsLayer({ x: 10, y: 10 });

          const comment = 'Test Comment (main user)';
          const ownerComments = new CommentsPanelPage(ownerViewModePage.page);
          await ownerComments.postComment(comment);
          await ownerComments.isCommentDisplayedInPopUp(comment);
          await ownerViewModePage.page.close();
        },
      );

      await demoTeamWithInviteeTest.step(
        'As the admin, post a comment in view mode and verify both are shown',
        async () => {
          await openTeamFile(invitee.page, team.id);
          adminViewModePage = await invitee.workspacePage.openViewMode();
          secondPage = adminViewModePage.page;
          await adminViewModePage.viewerHeader.openSection('Comments');
          await adminViewModePage.clickCommentsLayer();
          const comment2 = 'Test Comment (main user)';
          adminComments = new CommentsPanelPage(secondPage);
          await adminComments.postComment(comment2);
          await adminComments.isCommentDisplayedInPopUp(comment2);
          await adminComments.checkCommentCount(2);
          await expect(secondPage).toHaveScreenshot('all-users-comments.png', {
            mask: [
              adminComments.commentsAuthorSection,
              adminComments.commentAvatarImage,
            ],
          });
        },
      );

      await demoTeamWithInviteeTest.step(
        'Filter to show only your comments and verify',
        async () => {
          await adminViewModePage.viewerHeader.selectCommentsOption(
            'Show only your comments',
          );
          await adminComments.checkCommentCount(1);
          await expect(secondPage).toHaveScreenshot('only-your-comments.png', {
            mask: [
              adminComments.commentsAuthorSection,
              adminComments.commentAvatarImage,
            ],
          });
        },
      );
    },
  );
});
