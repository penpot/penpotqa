const { expect } = require('@playwright/test');
const { BasePage } = require('../base-page');
const { McpMenuComponent } = require('../components/mcp-menu-component');
const { FilesGridComponent } = require('./files-grid-component');

exports.DashboardPage = class DashboardPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);

    // Dashboard Header
    this.dashboardHeaderContainer = page.getByTestId('dashboard-header');
    this.addProjectButton = page.getByRole('button', { name: 'New project' });
    this.alertMessage = page.getByRole('alert');
    this.personalProjectsText = page.getByRole('heading', {
      name: 'Personal Projects',
    });

    // Dashboard Header > Layout View
    this.layoutListViewButton = page.getByRole('button', { name: 'List view' });
    this.layoutGridViewButton = page.getByRole('button', { name: 'Grid view' });

    // Dashboard Header > MCP (only on the Projects and Drafts pages)
    this.mcpMenu = new McpMenuComponent(page, this.dashboardHeaderContainer);

    // Content > grid of file cards (Drafts, a project, Projects)
    this.filesGrid = new FilesGridComponent(page);

    // Deleted Navigation
    this.recentTab = page.getByTestId('recent-tab');
    this.deletedTab = page.getByTestId('deleted-tab');

    // Files Grid
    this.dashboardFilesGrid = page.locator(
      '.main_ui_dashboard_grid__dashboard-grid',
    );
    this.numberOfFilesText = page.locator(
      'div[class*="project-name-wrapper"] span[class*="projects__info"]',
    );
    this.fileTile = this.dashboardFilesGrid.getByRole('button');
    this.fileNameTitle = page.locator('div[class*="item-info"] h3');
    this.deleteFileMenuItem = page.getByTestId('file-delete');
    this.deleteFileButton = page.getByRole('button', { name: 'Delete file' });
    this.deleteMultipleFilesMenuItem = page.getByTestId('file-delete-multi');
    this.deleteMultipleFilesButton = page.getByRole('button', {
      name: 'Delete files',
    });
    this.openFileInNewTabMenuItem = page.getByTestId('file-open-new-tab');
    this.deleteFileModalWindow = page.locator(
      '.main_ui_delete_shared__modal-container',
    );
    this.deletedFileSuccessMessage = page.getByText(
      'Your file has been deleted successfully',
    );
    this.deletedSharedElementList = this.deleteFileModalWindow.getByRole('listitem');
    this.deletedProjectSuccessMessage = page.getByText(
      'Your project has been deleted successfully',
    );
    this.createFileButtonPlaceholder = page
      .locator('[class*="empty-project-container"]')
      .getByTitle('Add file');
    this.createFileButtonOldPlaceholder = page.locator(
      'div[class*="dashboard-grid"] button[class*="create-new"]',
    );
    this.moveButton = page.getByRole('button', { name: 'Move' });
    this.createFileButtonTitlePanel = page.getByRole('button', {
      name: '+ New File',
    });
    this.createFileButtonDraftsTab = page.getByTestId('new-file');
    this.renameFileMenuItem = page.getByTestId('file-rename');
    this.duplicateFileMenuItem = page.getByRole('menuitem', { name: 'Duplicate' });
    this.addFileAsSharedLibraryMenuItem = page
      .getByTestId('file-shared-toggle')
      .filter({ hasText: 'Add as Shared Library' });
    this.addFileAsSharedLibraryButton = page.getByRole('button', {
      name: 'Add as Shared Library',
    });
    this.sharedLibraryIcon = page.locator('use[href="#icon-library"]');
    this.unpublishFileAsSharedLibraryMenuItem = page
      .getByTestId('file-shared-toggle')
      .filter({ hasText: 'Unpublish' });
    this.unpublishFileAsSharedLibraryButton = page.getByRole('button', {
      name: 'Unpublish',
    });
    this.moveToFileMenuItem = page.getByTestId('file-move-to');
    this.moveToOtherTeamMenuItem = page
      .getByRole('menuitem')
      .filter({ hasText: 'Move to other team' });
    this.draftsContextMenuItem = page.getByRole('menuitem', {
      name: 'Drafts',
      exact: true,
    });
    this.dashboardLibraryItem = this.dashboardFilesGrid
      .getByRole('button')
      .locator('.main_ui_dashboard_grid__library-thumbnail');
    this.downloadFilePenpotMenuItem = page.getByTestId('download-binary-file');
    this.dashboardSection = page.locator('[class="main_ui_dashboard__dashboard"]');
    this.downloadFileTickIcon = page.locator('use[href="#icon-status-tick"]');
    this.downloadFileCloseButton = page.getByRole('button', {
      name: 'Done',
      exact: true,
    });
    this.fileNameInput = page.locator('div[class*="edit-wrapper"]');
    this.fileOptionsMenuButton = this.fileTile
      .first()
      .getByRole('button', { name: 'Options' });
    this.fileOptionsMenu = page.getByRole('menu');
    this.headerOptionsMenuButton = this.dashboardHeaderContainer.getByRole(
      'button',
      { name: 'Options' },
    );
    this.dashboardFilesItemDate = page.locator('[class*="list-item-date"]');

    // Projects Section
    this.projectsContainer = page.locator(
      '.main_ui_dashboard_projects__dashboard-container',
    );
    this.projectNameInput = this.projectsContainer.getByRole('textbox');
    this.projectNameTitle = this.projectsContainer.getByRole('heading');
    this.projectOptionsMenuButton =
      this.projectsContainer.getByTestId('project-options');
    this.projectOptions = page.getByRole('button', { name: 'Options' }).first();

    // Projects > Options Context Menu
    this.projectOptionsMenuContainer = page.getByRole('menu');
    this.deleteProjectMenuItem = this.projectOptionsMenuContainer.getByRole(
      'menuitem',
      { name: 'Delete', exact: true },
    );
    this.renameProjectMenuItem = this.projectOptionsMenuContainer.getByRole(
      'menuitem',
      { name: 'Rename', exact: true },
    );
    this.duplicateProjectMenuItem = this.projectOptionsMenuContainer.getByRole(
      'menuitem',
      { name: 'Duplicate', exact: true },
    );
    this.pinUnpinProjectButton = this.projectsContainer.getByRole('button', {
      name: 'Pin/Unpin',
    });
    this.fileImport = page.getByTestId('file-import');

    // Import Penpot Files Modal
    this.importModal = page.locator('.main_ui_dashboard_import__modal-container');
    this.modalTitle = this.importModal.getByRole('heading', {
      name: 'Import file',
      exact: true,
    });
    this.modalContinueButton = this.importModal.getByRole('button', {
      name: 'Continue',
    });
    this.feedbackBannerMessage = this.importModal.getByRole('alert').first();
    this.feedbackBannerDisclaimer = this.importModal.locator(
      '.main_ui_dashboard_import__import-error-disclaimer',
    );
    this.feedbackBannerAcceptButton = this.importModal.getByRole('button', {
      name: 'Accept',
    });

    // Delete Project > Modal
    this.deleteProjectButton = this.page.getByRole('button', {
      name: 'Delete project',
    });

    // Sidebar Menu Items
    this.projectsSidebarItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Projects' });
    this.draftsSidebarItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Drafts' });
    this.librariesSidebarItem = page
      .getByRole('listitem')
      .filter({ hasText: 'Libraries' });

    // Sidebar Section > Pinned Projects
    this.pinnedProjectsSidebar = page.getByTestId('pinned-projects');
    this.pinnedProjectsSidebarItem =
      this.pinnedProjectsSidebar.getByRole('listitem');
    this.pinnedProjectsSidebarEmpty = this.pinnedProjectsSidebar.locator(
      '.main_ui_dashboard_sidebar__empty-text',
    );

    // Sidebar section > Search Input
    this.searchInput = page.getByPlaceholder('Search');
    this.searchTextMessage = page.locator('.main_ui_dashboard_search__text');

    // Sidebar section > Fonts
    this.fontsSidebarItem = page.getByTestId('fonts');
    this.uploadFontSelector = page.locator('#font-upload');
    this.addCustomFontButton = page.getByRole('button', {
      name: 'Add custom font',
      exact: true,
    });
    this.uploadFontButton = page.getByRole('button', {
      name: 'Upload',
      exact: true,
    });
    this.uploadAllFontsButton = page.getByRole('button', {
      name: 'Upload all',
      exact: true,
    });
    this.installedFontsTable = page.getByText('Installed fontsFont');

    this.fontNameTableCell = this.installedFontsTable.locator(
      'div[class*="table-row"] div[class*="dashboard_fonts__family"]',
    );
    this.fontStyleTableCell = this.installedFontsTable.locator(
      'div[class*="table-row"] div[class*="dashboard_fonts__variants"]',
    );
    this.fontOptionsMenuButton = this.installedFontsTable.getByRole('button', {
      name: 'Options',
      exact: true,
    });
    this.editFontMenuItem = page.locator('#font-edit');
    this.deleteFontMenuItem = page.locator('#font-delete');
    this.deleteFontButton = page.getByRole('button', {
      name: 'Delete',
      exact: true,
    });
    this.cancelDeleteFontButton = page.getByRole('button', { name: 'Cancel' });
    this.fontsTablePlaceholder = page.locator(
      'div[class*="fonts-placeholder"] div[class*="label"]',
    );
    this.fontNameInput = page.locator('div[class*="table-row"] input[type="text"]');
    this.saveFontButton = page.getByRole('button', { name: 'Save' });
    this.searchFontInput = page.getByPlaceholder('Search font');
    this.fontFormatError = this.successMessage;

    // Libraries & Templates Section
    this.librariesHideButton = page.getByRole('button', {
      name: 'Libraries & Templates Hide',
    });
    this.librariesShowButton = page.getByRole('button', {
      name: 'Libraries & Templates Show',
    });
    this.templatesSection = page.locator(
      'div[class*="dashboard-templates-section"]',
    );
    this.librariesContainer = page.locator(
      '.main_ui_dashboard_libraries__dashboard-container',
    );
    this.libraryItemTitle = this.librariesContainer.getByRole('heading');
    this.noLibrariesText = page.getByText('No libraries yet.');

    // Onboarding Modal
    this.onboardingModalContainer = page.locator(
      '.main_ui_onboarding_questions__modal-container',
    );
    this.onboardingTeamModalContainer = page.locator(
      '.main_ui_onboarding_team_choice__modal-container',
    );
    this.onboardingContinueBtn = page.locator(
      'button[class="main_ui_onboarding_newsletter__accept-btn"]',
    );
    this.onboardingHeader = page.locator('h1[data-testid="onboarding-welcome"]');
    this.planingToUsingDropdown = page.locator('div[class*="custom-select"]');
    this.planingToUsingDropdownLabel = page
      .locator('div[class*="custom-select"] span')
      .first();
    this.planingOtherInput = page.locator('#planning-other');
    this.toolOtherInput = page.locator('#experience-design-tool-other[type="text"]');
    this.responsibilityOtherInput = page.locator('#role-other');
    this.roleOtherInput = page.locator('#responsability-other');
    this.startWithOtherInput = page.locator('#start-with-other[type="text"]');
    this.refererOtherInput = page.locator('#referer-other[type="text"]');
    this.nextButton = page.locator('button[label="Next"]');
    this.previousButton = page.getByRole('button', { name: 'Previous' });
    this.startButton = page.getByRole('button', { name: 'Start', exact: true });
    this.figmaTool = page.locator('//input[@id="experience-design-tool-figma"]/..');
    this.toolsButton = page.locator(
      'label[class*="components_forms__radio-label-image"]',
    );
    this.onboardingNewsHeader = page.locator(
      '*[data-testid="onboarding-newsletter-title"]',
    );
    this.onboardingNewsUpdatesCheckbox = page.locator(
      'label[for="newsletter-updates"]',
    );
    this.onboardingNewsCheckbox = page.locator('label[for="newsletter-news"]');
    this.onboardingCreateTeamInput = page.getByPlaceholder('Team name');
    this.onboardingCreateTeamButton = page
      .getByRole('button')
      .filter({ hasText: 'Create team' });
    this.onboardingContinueWithoutTeamBtn = page.getByText('Continue without team');
    this.onboardingInviteInput = page.getByPlaceholder('Emails, comma separated');
    this.selectedRadioButtonLabel = page
      .locator('label[class*="components_forms__radio-label checked"]')
      .first();
    this.selectedRadioImageLabel = page
      .locator('label[class*="checked"] span[class*="text"]')
      .first();
    this.onboardingPaginator = page.locator(
      'div[class*="onboarding_questions__paginator"]',
    );
    this.onboardingLetsGoBtn = page.getByRole('button', {
      name: 'Continue',
      exact: true,
    });
    this.onboardingFirstHeader = page.locator(
      '*[class*="onboarding_questions__modal-title"]',
    );
    this.whatNewsHeader = page.getByText('What’s new in Penpot?', { exact: true });
    this.pluginModalHeader = page.getByText(
      'Build Plugins and enhance your workflow',
      { exact: true },
    );
    this.pluginModalContinueBtn = page.getByRole('button', { name: 'Continue' });
    this.pluginModalGoBtn = page.getByRole('button', { name: "Let's go" });

    // Comment Notifications
    this.notificationButton = page.getByTestId('open-comments');
    this.unreadNotification = this.notificationButton.locator(
      'div[class*="comments__unread"]',
    );
    this.notificationReplyUserName = page.locator(
      'div[class*="comments__author-fullname"]',
    );
    this.notificationReplyText = page.locator('[class*="comments__comment-text"]');
    this.notificationUnreadReplyCount = page.locator(
      '[class*="comments__replies-unread"]',
    );
    this.notificationMarkAllAsReadButton = page.getByRole('button', {
      name: 'Mark all as read',
    });
    this.noNotificationsMessage = page.getByText("You're all caught up!");
    this.markedAllNotificationAsReadMessage = page.getByText(
      'Marked all notifications as read',
      { exact: true },
    );
    this.subscriptionName = page
      .locator('[class*="nitrate-current-plan"]')
      .getByRole('button');
  }

  getFileButtonByName(fileName) {
    return this.dashboardFilesGrid.getByRole('button', { name: fileName });
  }

  async createFileViaPlaceholder() {
    await this.createFileButtonPlaceholder.first().click();
  }

  async createFileViaProjectPlaceholder() {
    await this.createFileButtonOldPlaceholder.first().click();
  }

  async createFileViaTitlePanel() {
    await this.createFileButtonTitlePanel.first().click({ force: true });
  }

  async deleteFileViaRightclick() {
    await this.fileTile.first().click({ button: 'right' });
    await this.deleteFileMenuItem.click();
    await this.confirmDeleteFile();
  }

  async deleteFileViaOptionsIcon() {
    await this.fileTile.first().hover();
    await this.fileOptionsMenuButton.first().hover();
    await this.fileOptionsMenuButton.first().click();
    await this.deleteFileMenuItem.click();
    await this.confirmDeleteFile();
  }

  /**
   * @param {number} count number of selected files
   */
  async deleteSelectedFilesViaRightClick(count) {
    await this.fileTile.first().click({ button: 'right' });
    await expect(this.deleteMultipleFilesMenuItem).toHaveText(
      `Delete ${count} files`,
    );
    await this.deleteMultipleFilesMenuItem.click();
    await this.deleteMultipleFilesButton.click();
  }

  /** @returns {Promise<import('@playwright/test').Page>} the new tab */
  async openFileInNewTabViaRightClick() {
    const newPage = this.page.context().waitForEvent('page');
    await this.fileTile.first().click({ button: 'right' });
    await this.openFileInNewTabMenuItem.click();
    return newPage;
  }

  /** @returns {Promise<import('@playwright/test').Page>} the new tab */
  async openFileInNewTabViaOptionsIcon() {
    const newPage = this.page.context().waitForEvent('page');
    await this.clickOnFileOptions();
    await this.openFileInNewTabMenuItem.click();
    return newPage;
  }

  async confirmDeleteFile() {
    await Promise.all([
      this.page.waitForResponse(
        (response) =>
          response.url().includes('/api/main/methods/delete-file') &&
          response.request().method() === 'POST' &&
          response.status() === 204,
        { timeout: 30000 },
      ),
      this.deleteFileButton.click(),
    ]);
  }

  async isDeletedFileSuccessMessageVisible() {
    await expect(this.deletedFileSuccessMessage).toBeVisible();
  }

  async isDeletedFileSuccessMessageNotVisible() {
    await expect(this.deletedFileSuccessMessage).toBeHidden({ timeout: 15000 });
  }

  async deleteFiles() {
    let counter = 0;
    while (await this.fileTile.count()) {
      await this.fileTile.first().click({ button: 'right' });
      await this.deleteFileMenuItem.click();
      await this.confirmDeleteFile();
      counter++;
    }
    await expect(this.fileTile).toHaveCount(0);
  }

  async deleteFilesIfExist() {
    await this.numberOfFilesText.waitFor();
    const text = (await this.numberOfFilesText.innerText()).valueOf();
    if (!text.includes('0 files')) {
      await this.deleteFiles();
    }
  }

  async deleteProjectViaRightclick() {
    await this.projectNameTitle.first().click({ button: 'right' });
    await this.deleteProjectMenuItem.click();
    await this.confirmDeleteProject();
  }

  async deleteProjectViaOptionsIcon() {
    await this.projectNameTitle.first().hover();
    await this.projectOptionsMenuButton.first().click({ force: true });
    await this.deleteProjectMenuItem.click();
    await this.confirmDeleteProject();
  }

  async confirmDeleteProject() {
    await Promise.all([
      this.page.waitForResponse(
        (response) =>
          response.url().includes('/api/main/methods/delete-project') &&
          response.request().method() === 'POST' &&
          response.status() === 204,
        { timeout: 30000 },
      ),
      this.deleteProjectButton.click(),
    ]);
  }

  async isDeletedProjectSuccessMessageVisible() {
    await expect(this.deletedProjectSuccessMessage).toBeVisible();
  }

  async isDeletedProjectSuccessMessageNotVisible() {
    await expect(this.deletedProjectSuccessMessage).toBeHidden({ timeout: 15000 });
  }

  async deleteProjectsIfExist() {
    const count = await this.projectNameTitle.count();

    for (let i = 0; i < count; i++) {
      const project = this.projectNameTitle.nth(0);
      const name = await project.innerText();

      if (!name.includes('Drafts')) {
        await project.click({ button: 'right' });
        await this.deleteProjectMenuItem.click();
        await this.confirmDeleteProject();
      }
    }

    await expect(this.projectNameTitle).toHaveCount(1);
  }

  async waitForPageLoaded() {
    await this.page.waitForLoadState('networkidle');
  }

  async isDashboardOpenedAfterLogin() {
    await this.page.waitForURL(/.*dashboard-recent\&team-id/, {
      waitUntil: 'load',
    });
  }

  async isPersonalProjectsVisible(visible = true) {
    visible
      ? await expect(
          this.personalProjectsText,
          'Redirected to Personal Projects',
        ).toBeVisible()
      : await expect(
          this.personalProjectsText,
          'Personal Projects is not shown',
        ).not.toBeVisible();
  }

  async checkNumberOfFiles(numberOfFiles) {
    await expect(this.numberOfFilesText.first()).toHaveText(numberOfFiles);
  }

  async renameFile(oldFileName, newFileName, byRightClick = true) {
    const fileTitle = this.page.getByRole('button', { name: oldFileName }).first();
    let text = await fileTitle.textContent();

    if (byRightClick) {
      await fileTitle.click({ button: 'right' });
    } else {
      await this.clickOnFileOptions();
    }
    await this.renameFileMenuItem.click();
    await this.fileNameInput.click();
    for (let i = 0; i <= text.length; i++) {
      await this.page.keyboard.press('Backspace');
    }
    await this.fileNameInput.pressSequentially(newFileName);
    await this.page.keyboard.press('Enter');
    await this.isFilePresentWithName(newFileName);
  }

  async isFilePresentWithName(fileName) {
    const fileNameTitle = this.page
      .getByRole('button', { name: fileName })
      .locator(`div[class*="item-info"] h3`);
    await expect(fileNameTitle).toHaveText(fileName);
  }

  async isFileNotVisible(fileName) {
    await expect(this.fileNameTitle).not.toBeVisible();
  }

  async duplicateFileViaRightclick() {
    await this.fileTile.first().click({ button: 'right' });
    await this.duplicateFileMenuItem.click();
  }

  async duplicateFileViaOptionsIcon() {
    await this.clickOnFileOptions();
    await this.duplicateFileMenuItem.click();
  }

  async addFileAsSharedLibraryViaRightclick() {
    await this.fileTile.first().click({ button: 'right' });
    await this.addFileAsSharedLibraryMenuItem.click();
    await this.addFileAsSharedLibraryButton.click();
  }

  async clickOnFileOptions() {
    await this.fileTile.first().hover();
    await this.fileOptionsMenuButton.first().hover();
    await this.fileOptionsMenuButton.first().click();
  }

  async addFileAsSharedLibraryViaOptionsIcon() {
    await this.clickOnFileOptions();
    await this.addFileAsSharedLibraryMenuItem.click();
    await this.addFileAsSharedLibraryButton.click();
  }

  async unpublishFileAsSharedLibraryViaRightclick() {
    await this.fileTile.first().click({ button: 'right' });
    await this.unpublishFileAsSharedLibraryMenuItem.click();
    await this.unpublishFileAsSharedLibraryButton.click();
  }

  async unpublishFileAsSharedLibraryViaOptionsIcon() {
    await this.clickOnFileOptions();
    await this.unpublishFileAsSharedLibraryMenuItem.click();
    await this.unpublishFileAsSharedLibraryButton.click();
  }

  async isSharedLibraryIconDisplayed() {
    await expect(this.sharedLibraryIcon).toBeVisible();
  }

  async isSharedLibraryIconNotDisplayed() {
    await expect(this.sharedLibraryIcon).not.toBeVisible();
  }

  async hideLibrariesAndTemplatesCarrousel() {
    // Wait for the carousel to render first: a fresh account starts with it open,
    // and checking too early would skip the click and leave it blocking the grid.
    await expect(
      this.librariesHideButton.or(this.librariesShowButton),
    ).toBeVisible();
    if (await this.librariesHideButton.isVisible()) {
      await this.librariesHideButton.click();
      await expect(this.librariesShowButton).toBeVisible();
    }
  }

  async showLibrariesAndTemplatesCarrousel() {
    if (await this.librariesShowButton.isVisible()) {
      await this.librariesShowButton.click();
    }
  }

  async downloadFromLibrariesAndTemplates(libraryAndTemplateName) {
    const libraryAndTemplate = this.templatesSection.getByRole('button', {
      name: libraryAndTemplateName,
    });
    await expect(libraryAndTemplate).toBeVisible();
    await libraryAndTemplate.click();
    await expect(this.modalTitle).toBeVisible();
    await this.modalContinueButton.click();
    await expect(this.modalTitle).not.toBeVisible();
  }

  async downloadFileViaRightClick() {
    await this.fileTile.first().click({ button: 'right' });

    await Promise.all([
      this.page.waitForEvent('download'),
      this.downloadFilePenpotMenuItem.click(),
    ]);
    await expect(this.downloadFileTickIcon).toBeVisible();
    await this.downloadFileCloseButton.click();
  }

  async downloadFileViaOptionsIcon() {
    await this.clickOnFileOptions();

    await Promise.all([
      this.page.waitForEvent('download'),
      this.downloadFilePenpotMenuItem.click(),
    ]);
    await expect(this.downloadFileTickIcon).toBeVisible();
    await this.downloadFileCloseButton.click();
  }

  async clickAddProjectButton() {
    await Promise.all([
      this.page.waitForResponse(
        (response) =>
          response.url().includes('/api/main/methods/create-project') &&
          response.request().method() === 'POST' &&
          response.status() === 200,
        { timeout: 30000 },
      ),
      this.addProjectButton.click(),
    ]);
  }

  async setProjectName(projectName) {
    await this.projectNameInput.fill(projectName);
    await this.page.keyboard.press('Enter');
  }

  async isProjectTitleDisplayed(projectName) {
    await expect(this.projectNameTitle.first()).toHaveText(projectName);
  }

  async isProjectByNameDisplayed(projectName) {
    await expect(this.projectNameTitle.getByText(projectName)).toBeVisible();
  }

  async waitForGetProjectsRequest() {
    await this.page.waitForResponse(
      (response) =>
        response.url().includes('/api/main/methods/get-projects') &&
        response.request().method() === 'GET' &&
        response.status() === 200,
    );
  }

  async isProjectTitleNotVisible(projectName) {
    const deletedProject = this.projectNameTitle.getByText(projectName, {
      exact: true,
    });

    // Avoids a stale get-projects response resurrecting the deleted project.
    await Promise.all([this.waitForGetProjectsRequest(), this.refreshPage()]);

    await expect(deletedProject, 'Project title should be hidden').toBeHidden({
      timeout: 15000,
    });
  }

  async createProject(projectName) {
    await this.clickAddProjectButton();
    await this.setProjectName(projectName);
  }

  async renameProjectViaRightClick(projectName) {
    let text = await this.projectNameTitle.first().textContent();
    await this.projectNameTitle.first().click({ button: 'right' });
    await this.renameProjectMenuItem.click();
    await this.projectNameInput.click();
    for (let i = 0; i <= text.length; i++) {
      await this.page.keyboard.press('Backspace');
    }
    await this.projectNameInput.pressSequentially(projectName);
    await this.page.keyboard.press('Enter');
    await expect(this.projectNameTitle.first()).toHaveText(projectName);
  }

  async renameProjectViaOptionsIcon(projectName) {
    let text = await this.projectNameTitle.first().textContent();
    await this.projectNameTitle.first().hover();
    await this.projectOptionsMenuButton.first().click({ force: true });
    await this.renameProjectMenuItem.click();
    await this.projectNameInput.click();
    for (let i = 0; i <= text.length; i++) {
      await this.page.keyboard.press('Backspace');
    }
    await this.projectNameInput.pressSequentially(projectName);
    await this.page.keyboard.press('Enter');
    await expect(this.projectNameTitle.first()).toHaveText(projectName);
  }

  async duplicateProjectViaRightclick() {
    await this.projectNameTitle.first().click({ button: 'right' });
    await this.duplicateProjectMenuItem.click();
  }

  async duplicateProjectViaOptionsIcon() {
    await this.projectNameTitle.first().hover();
    await this.projectOptionsMenuButton.first().click({ force: true });
    await this.duplicateProjectMenuItem.click();
  }

  /**
   * Opens a section from the dashboard sidebar and checks the page header.
   * @param {'Projects' | 'Drafts' | 'Fonts' | 'Libraries'} item Sidebar option to click.
   * @param {string} [header] Expected page header; defaults to `item`. The
   *   Projects page of the personal team shows "Personal Projects".
   */
  async openSidebarItem(item, header = item) {
    switch (item) {
      case 'Projects':
        await this.projectsSidebarItem.click();
        break;
      case 'Drafts':
        await this.draftsSidebarItem.click();
        break;
      case 'Fonts':
        await this.fontsSidebarItem.click();
        break;
      case 'Libraries':
        await this.librariesSidebarItem.click();
        break;
    }
    await expect(this.header).toHaveText(header);
  }

  async getProjectHeadingByName(projectName) {
    return this.projectNameTitle.getByText(projectName, { exact: true });
  }

  /**
   * Check if the project item name is truncated with '...' in the projects list.
   * @param {string} projectName - The name of the project item.
   */
  async isProjectItemNameTruncated(projectName) {
    const projectItem = await this.getProjectHeadingByName(projectName);
    const elementHandle = await projectItem.elementHandle();

    const isTruncated = await elementHandle.evaluate((el) => {
      return el.scrollWidth > el.clientWidth;
    });

    expect(isTruncated, 'Project item name is truncated').toBe(true);
  }

  /**
   * Get a project wrapper element by its name. Useful for locating buttons within the project item.
   * @param {string} name - The name of the project.
   * @returns {Locator} - The locator for the project wrapper element.
   */
  async getProjectWrapperByName(projectName) {
    return this.page
      .locator('.main_ui_dashboard_projects__project-name-wrapper')
      .filter({ hasText: projectName }, { exact: true });
  }

  async getPinnedProjectItemFromSidebar(projectName) {
    return this.pinnedProjectsSidebarItem.getByText(projectName);
  }

  async openPinnedProjectFromSidebar(projectName) {
    const pinnedProject = await this.getPinnedProjectItemFromSidebar(projectName);
    await pinnedProject.click();
    await this.isHeaderDisplayed(projectName);
  }

  async getLibraryHeadingByName(name) {
    return this.libraryItemTitle.getByText(name, { exact: true });
  }

  async checkNoLibrariesExist() {
    await expect(
      this.noLibrariesText,
      'No libraries yet. message is visible',
    ).toBeVisible();
  }

  /**
   * Check if the library item name is truncated with '...'.
   * @param name of the library item
   */
  async isLibraryItemNameTruncated(name) {
    const libraryItem = await this.getLibraryHeadingByName(name);
    const elementHandle = await libraryItem.elementHandle();

    const isTruncated = await elementHandle.evaluate((el) => {
      return el.scrollWidth > el.clientWidth;
    });

    expect(isTruncated, 'Library item name is truncated').toBe(true);
  }

  /**
   * Click the Pin/Unpin button of the first project in the list.
   */
  async clickPinProjectButton() {
    await this.pinUnpinProjectButton.first().click();
  }

  async pinProjectByName(projectName) {
    const projectToPin = (await this.getProjectWrapperByName(projectName)).getByRole(
      'button',
      { name: 'Pin/Unpin' },
    );
    await projectToPin.click();
  }

  async isPinUnpinButtonActive() {
    await expect(
      this.pinUnpinProjectButton,
      'First Pin button is Active',
    ).toHaveAttribute('aria-pressed', 'true');
  }

  async isPinUnpinButtonInactive() {
    await expect(
      this.pinUnpinProjectButton,
      'First Pin button is inactive',
    ).toHaveAttribute('aria-pressed', 'false');
  }

  /**
   * Check if the pinned project item name is truncated with '...' in the sidebar.
   * @param name of the pinned project item
   */
  async isPinnedProjectItemNameTruncated(projectName) {
    const pinnedItem = await this.getPinnedProjectItemFromSidebar(projectName);
    const elementHandle = await pinnedItem.elementHandle();

    const isTruncated = await elementHandle.evaluate((el) => {
      return el.scrollWidth > el.clientWidth;
    });

    expect(isTruncated, 'Pinned project item name is truncated').toBe(true);
  }

  async checkPinnedProjectsSidebarItem(text, empty = false) {
    empty
      ? await expect(this.pinnedProjectsSidebarEmpty).toHaveText(text)
      : await expect(this.pinnedProjectsSidebarItem).toHaveText(text);
  }

  async search(text) {
    await this.searchInput.pressSequentially(text);
  }

  async fillSearchInput(text) {
    await this.searchInput.fill(text);
  }

  async uploadFont(filePath) {
    await this.uploadFontSelector.setInputFiles(filePath);
    await this.uploadFontButton.click();
    await this.uploadFontButton.waitFor({ state: 'hidden' });
  }

  async uploadAllFonts(filePaths) {
    await this.uploadFontSelector.setInputFiles(filePaths);
    await this.uploadAllFontsButton.click();
    await this.uploadAllFontsButton.waitFor({ state: 'hidden' });
  }

  async uploadFontWithInvalidFormat(filePath) {
    const fontName = filePath.split('/')[1];
    const warning = `The font '${fontName}' could not be loaded`;
    await this.uploadFontSelector.setInputFiles(filePath);
    await expect(this.fontFormatError).toHaveText(warning);
  }

  async isFontExists(fontName, fontStyle) {
    await expect(this.fontNameTableCell).toHaveText(fontName);
    await expect(this.fontStyleTableCell).toHaveText(fontStyle);
  }

  async fontExistsAtIndex(index, fontName, fontStyle) {
    await expect(this.fontNameTableCell.nth(index)).toContainText(fontName);
    await expect(this.fontStyleTableCell.nth(index)).toContainText(fontStyle);
  }

  async areFontsListed(fonts) {
    for (const [index, { fontName, fontStyle }] of fonts.entries()) {
      await this.fontExistsAtIndex(index, fontName, fontStyle);
    }
  }

  async isFontNotExist(fontName) {
    await expect(this.fontNameTableCell).not.toHaveText(fontName);
  }

  async deleteFont() {
    await this.fontOptionsMenuButton.click();
    await this.deleteFontMenuItem.click();
    await this.deleteFontButton.click();
  }

  async cancelDeleteFont() {
    await this.fontOptionsMenuButton.click();
    await this.deleteFontMenuItem.click();
    await this.cancelDeleteFontButton.click();
  }

  async isFontsTablePlaceholderDisplayed(text) {
    await expect(this.fontsTablePlaceholder).toHaveText(text);
  }

  async editFont(newFontName) {
    await this.fontOptionsMenuButton.click();
    await this.editFontMenuItem.click();
    await this.fontNameInput.fill(newFontName);
    await this.saveFontButton.click();
  }

  async searchFont(fontName) {
    await this.searchFontInput.pressSequentially(fontName);
    await expect(this.fontNameTableCell).toHaveCount(1);
  }

  async openFile() {
    await this.fileTile.first().dblclick();
  }

  async importFileProcessingSuccess(file) {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.fileImport.click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(file);
    await this.confirmFileImport();
  }

  async confirmFileImport() {
    await expect(this.modalTitle, 'Import file modal is visible').toBeVisible();
    await this.modalContinueButton.click();
    await this.feedbackBannerMessage.waitFor({ timeout: 60000 });
    await expect(this.feedbackBannerMessage).toHaveText(
      '1 file has been imported successfully.',
    );
    await this.clickOnModalAcceptButton();
  }

  async importFileProcessingError(file) {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.fileImport.click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(file);
    await expect(this.modalTitle, 'Import file modal is visible').toBeVisible();
    await expect(this.importWarningMessageText).toHaveText(
      'Some files containted invalid objects that have been removed.',
    );
    await this.modalCancelButton.click();
  }

  async importFileUploadError(file) {
    const fileChooserPromise = this.page.waitForEvent('filechooser');
    await this.fileImport.click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(file);
    await expect(this.modalTitle, 'Import file modal is visible').toBeVisible();
    await this.modalContinueButton.click();
    await this.feedbackBannerMessage.waitFor({ timeout: 60000 });
    await expect(this.feedbackBannerMessage).toHaveText(
      'Not all files have been imported',
    );
  }

  async importFile(file) {
    await this.projectOptions.click();
    await this.importFileProcessingSuccess(file);
  }

  async importFileFromProjectPage(file) {
    await this.headerOptionsMenuButton.click();
    await this.importFileProcessingSuccess(file);
  }

  async importFileWithInvalidFormat(file) {
    await this.headerOptionsMenuButton.click();
    await this.importFileProcessingError(file);
  }

  async importFileWithInvalidFile(file) {
    await this.projectOptions.click();
    await this.importFileUploadError(file);
  }

  async importAndOpenFile(file) {
    await this.importFile(file);
    await this.openFile();
  }

  async isImportErrorDisplayed(text) {
    await expect(
      this.feedbackBannerMessage,
      'Feedback banner message should indicate import error',
    ).toHaveText('Not all files have been imported');
    await expect(
      this.feedbackBannerDisclaimer,
      `Feedback banner disclaimer should contain specific error text ${text}`,
    ).toContainText(text);
  }

  async openFileWithName(name) {
    const fileTitle = this.page.getByRole('button', { name: name });
    await fileTitle.first().dblclick();
  }

  async isFileVisibleByName(name) {
    const elem = this.page.getByRole('button', { name: name });
    await expect(
      elem.first(),
      `File with name ${name} should be visible`,
    ).toBeVisible();
  }

  async isFileByNameNotVisible(name) {
    await expect(
      this.getFileButtonByName(name),
      `File with name ${name} should not be visible`,
    ).toHaveCount(0);
  }

  async deleteFileWithNameViaRightClick(name) {
    const elem = this.page.getByRole('button', { name: name }).first();
    await elem.click({ button: 'right' });
    await this.deleteFileMenuItem.click();
  }

  async clickOnTeamMenuItem(teamName) {
    const teamMenuItem = this.page
      .getByRole('menuitem')
      .filter({ hasText: teamName })
      .first();
    await teamMenuItem.waitFor({ state: 'visible', timeout: 15000 });
    await teamMenuItem.click();
  }

  async clickDeleteFileButton() {
    await this.deleteFileButton.click();
  }

  async moveFileToOtherTeamViaRightClick(fileName, otherTeamName) {
    await this.waitSuccessMessageHidden();

    const elem = this.page.getByRole('button', { name: fileName }).first();
    await elem.click({ button: 'right' });

    await this.moveToFileMenuItem.waitFor({ state: 'visible' });
    await this.moveToFileMenuItem.click();

    await this.moveToOtherTeamMenuItem.waitFor({ state: 'visible' });
    await this.moveToOtherTeamMenuItem.click();

    await this.clickOnTeamMenuItem(otherTeamName);

    await this.draftsContextMenuItem.waitFor({ state: 'visible' });
    await this.draftsContextMenuItem.click();
  }

  async clickOnMoveButton() {
    await this.moveButton.click();
  }

  async addFileWithNameAsSharedLibraryViaRightClick(fileName) {
    const elem = this.page.getByRole('button', { name: fileName }).first();
    await elem.click({ button: 'right' });
    await this.addFileAsSharedLibraryMenuItem.click();
    await this.addFileAsSharedLibraryButton.click();
  }

  async clickOnOnboardingContinueBtn() {
    await this.onboardingContinueBtn.click();
    await this.page.waitForResponse(
      (response) =>
        response.url() ===
          `${process.env.BASE_URL}api/main/methods/push-audit-events` &&
        response.status() === 204,
    );
  }

  async isOnboardingModalNotVisible() {
    await expect(
      this.onboardingModalContainer,
      `Onboarding modal should not be visible`,
    ).not.toBeVisible();
  }

  async isOnboardingTeamModalNotVisible() {
    await expect(
      this.onboardingTeamModalContainer,
      `Onboarding team modal should not be visible`,
    ).not.toBeVisible();
  }

  async clickOnLetsGoBtn() {
    await this.onboardingLetsGoBtn.click();
  }
  async skipWhatNewsPopUp() {
    if (
      (await this.whatNewsHeader.isVisible()) &&
      (await this.onboardingLetsGoBtn.isVisible())
    ) {
      await this.clickOnLetsGoBtn();
    }
  }

  async skipPluginsPopUp() {
    if (
      (await this.pluginModalHeader.isVisible()) &&
      (await this.pluginModalContinueBtn.isVisible())
    ) {
      await this.clickOnPluginContinueBtn();
      await this.clickOnPluginGoBtn();
    }
  }

  async clickOnPluginContinueBtn() {
    await this.pluginModalContinueBtn.click();
  }

  async clickOnPluginGoBtn() {
    await this.pluginModalGoBtn.click();
  }

  async checkOnboardingWelcomeHeader(text) {
    await expect(this.onboardingHeader.first()).toHaveText(text);
  }

  async selectPlaningToUsing(option) {
    await this.planingToUsingDropdown.click();
    const optionSelector = await this.page.locator(`li span:has-text("${option}")`);
    await optionSelector.click();
  }

  async clickOnNextButton() {
    await this.nextButton.click();
  }

  async clickOnPrevButton() {
    await this.previousButton.click();
  }

  async clickOnStartButton() {
    await expect(this.startButton).not.toHaveAttribute('disabled');
    await this.startButton.click();
  }

  async fillSecondOnboardPage(branding, visual, wireframes) {
    await this.page
      .locator(
        `//input[@id="experience-branding-illustrations-marketing-pieces-${branding}"]/..`,
      )
      .click();
    await this.page
      .locator(
        `//input[@id="experience-interface-design-visual-assets-design-systems-${visual}"]/..`,
      )
      .click();
    await this.page
      .locator(
        `//input[@id="experience-interface-wireframes-user-journeys-flows-navigation-trees-${wireframes}"]/..`,
      )
      .click();
    await this.nextButton.click();
  }

  async selectFigmaTool() {
    await this.figmaTool.click();
  }

  async selectTeamSize(option) {
    await this.planingToUsingDropdown.last().click();
    const optionSelector = await this.page.locator(`li span:has-text("${option}")`);
    await optionSelector.click();
  }

  async isOnboardingNewsHeaderDisplayed() {
    await expect(this.onboardingNewsHeader).toBeVisible();
  }

  async isOnboardingNewsUpdatesCheckboxDisplayed() {
    await expect(this.onboardingNewsUpdatesCheckbox).toBeVisible();
  }

  async isOnboardingNewsCheckboxDisplayed() {
    await expect(this.onboardingNewsCheckbox).toBeVisible();
  }

  async clickOnOnboardingCreateEmptyTeamButton() {
    await this.onboardingCreateTeamButton.click();
  }

  async isOnboardingCreateTeamButtonActive() {
    await expect(
      this.onboardingCreateTeamButton,
      'Onboarding create team button should be active',
    ).not.toHaveAttribute('disabled');
  }

  async enterOnboardingTeamName(name) {
    await this.onboardingCreateTeamInput.fill(name);
  }

  async enterOnboardingInviteEmails(name) {
    await this.onboardingInviteInput.pressSequentially(name);
  }

  async clickOnOnboardingCreateTeamButton() {
    await this.onboardingCreateTeamButton.click();
  }

  async fillOnboardingQuestions() {
    await this.fillOnboardingFirstQuestions();
    await this.clickOnOnboardingContinueWithoutTeamButton();
    await this.skipWhatNewsPopUp();
    await this.skipPluginsPopUp();
  }

  async fillOnboardingFirstQuestions() {
    await this.isOnboardingFirstQuestionsVisible();
    await this.selectRadioButton('Work');
    await this.selectKindOfWork('Development');
    await this.clickOnNextButton();
    await this.selectFigmaTool();
    await this.clickOnNextButton();
    await this.selectDropdownOptions('Just me');
    await this.clickOnNextButton();
    await this.selectGetStartedQuestion('Prototyping');
    await this.clickOnStartButton();
    await this.isOnboardingModalNotVisible();
  }

  async isOnboardingFirstQuestionsVisible() {
    await expect(this.onboardingFirstHeader).toHaveText('Help us get to know you');
  }

  async selectRadioButton(name) {
    await this.page
      .locator(`label[class*="radio-label"]:has-text("${name}") span`)
      .first()
      .click();
  }

  async selectGetStartedQuestion(name) {
    await this.page
      .locator(`span[class*="forms__image-text"]:has-text("${name}")`)
      .click();
  }

  async selectDropdownOptions(option) {
    await this.planingToUsingDropdown.first().click();
    const optionSelector = await this.page
      .locator(`li span:has-text("${option}")`)
      .first();
    await optionSelector.click();
  }

  async selectLastDropdownOptions() {
    await this.planingToUsingDropdown.click();
    const optionSelector = await this.page
      .locator(`li span[class*="select__label"]`)
      .last();
    await optionSelector.click();
  }

  async selectLastTool() {
    await this.toolsButton.last().click();
  }

  async checkDropdownValue(value) {
    await expect(this.planingToUsingDropdownLabel).toHaveText(value);
  }

  async checkRadioButtonLabel(value) {
    await expect(this.selectedRadioButtonLabel).toHaveText(value);
  }

  async checkRadioImageLabel(value) {
    await expect(this.selectedRadioImageLabel).toHaveText(value);
  }

  async selectKindOfWork(option) {
    await this.planingToUsingDropdown.first().click();
    const optionSelector = await this.page.locator(`li span:has-text("${option}")`);
    await optionSelector.click();
  }

  async selectRole(option) {
    await this.planingToUsingDropdown.nth(1).click();
    const optionSelector = await this.page.locator(`li span:has-text("${option}")`);
    await optionSelector.click();
  }

  async checkOnboardingContinueWithoutTeamButtonVisible() {
    await expect(this.onboardingContinueWithoutTeamBtn).toBeVisible();
  }

  async clickOnOnboardingContinueWithoutTeamButton() {
    if (await this.onboardingContinueWithoutTeamBtn.isVisible()) {
      await this.onboardingContinueWithoutTeamBtn.click();
      await this.page.waitForResponse(
        (response) =>
          response.url() ===
            `${process.env.BASE_URL}api/main/methods/push-audit-events` &&
          response.status() === 204,
      );
    }
  }

  async isPlaningOtherInputVisible() {
    await expect(this.planingOtherInput).toBeVisible();
  }

  async enterPlaningOther(value) {
    await this.planingOtherInput.fill(value);
  }

  async isToolOtherInputVisible() {
    await expect(this.toolOtherInput).toBeVisible();
  }

  async enterOtherToolName(value) {
    await this.toolOtherInput.fill(value);
  }

  async isRoleOtherInputVisible() {
    await expect(this.roleOtherInput).toBeVisible();
  }

  async enterOtherRoleName(value) {
    await this.roleOtherInput.fill(value);
  }

  async isStartWithOtherInputVisible() {
    await expect(this.startWithOtherInput).toBeVisible();
  }

  async enterOtherStartWith(value) {
    await this.startWithOtherInput.fill(value);
  }

  async isKindOfWorkOtherInputVisible() {
    await expect(this.responsibilityOtherInput).toBeVisible();
  }

  async enterOtherKindOfWork(value) {
    await this.responsibilityOtherInput.fill(value);
  }

  async isReferOtherInputVisible() {
    await expect(this.refererOtherInput).toBeVisible();
  }

  async enterOtherRefer(value) {
    await this.refererOtherInput.fill(value);
  }

  async isNextBtnDisabled() {
    await expect(this.nextButton).toBeDisabled();
  }

  async isStartBtnDisabled() {
    await expect(this.startButton).toBeDisabled();
  }

  async selectLastKindOfWork() {
    await this.planingToUsingDropdown.first().click();
    const optionSelector = await this.page
      .locator(`li span[class*="select__label"]`)
      .last();
    await optionSelector.click();
  }

  async selectLastRole() {
    await this.planingToUsingDropdown.nth(1).click();
    const optionSelector = await this.page
      .locator(`li span[class*="select__label"]`)
      .last();
    await optionSelector.click();
  }

  async selectLastGetStartedQuestion() {
    await this.page.locator(`span[class*="forms__image-text"]`).last().click();
  }

  async selectLastRadioButton() {
    await this.page.locator(`label[class*="radio-label"] span`).last().click();
  }

  async checkPageNumber(number, allPages = 3) {
    await expect(this.onboardingPaginator).toHaveText(`${number}/${allPages}`);
  }

  async waitForCreateFilePlaceholderVisible() {
    await this.createFileButtonPlaceholder.first().waitFor({ state: 'visible' });
  }

  async isOptionButtonFromDraftPageVisible(visible = true) {
    visible
      ? await expect(this.headerOptionsMenuButton).toBeVisible()
      : await expect(this.headerOptionsMenuButton).not.toBeVisible();
  }

  async isCreateFileOnDraftsTabButtonVisible(visible = true) {
    visible
      ? await expect(this.createFileButtonDraftsTab.first()).toBeVisible()
      : await expect(this.createFileButtonDraftsTab.first()).not.toBeVisible();
  }

  async isAddCustomFontButtonVisible(visible = true) {
    visible
      ? await expect(this.addCustomFontButton).toBeVisible()
      : await expect(this.addCustomFontButton).not.toBeVisible();
  }

  async isAddProjectButtonVisible(visible = true) {
    visible
      ? await expect(this.addProjectButton).toBeVisible()
      : await expect(this.addProjectButton).not.toBeVisible();
  }

  async isUnreadNotificationVisible(visible = true) {
    visible
      ? await expect(this.unreadNotification).toBeVisible()
      : await expect(this.unreadNotification).not.toBeVisible();
  }

  async clickOnNotificationButton() {
    await this.notificationButton.click();
  }

  async checkNotificationReplyUserName(text) {
    await expect(this.notificationReplyUserName).toHaveText(text);
  }

  async checkNotificationReplyText(text) {
    await expect(this.notificationReplyText).toHaveText(text);
  }

  async checkNotificationUnreadReplyCount(text) {
    await expect(this.notificationUnreadReplyCount).toHaveText(text);
  }

  async clickFirstNotificationMessage() {
    await this.notificationUnreadReplyCount.first().click();
  }

  async clickOnNotificationMarkAsReadButton() {
    await this.notificationMarkAllAsReadButton.click();
  }

  async isNoNotificationsMessagePresent() {
    await expect(this.noNotificationsMessage).toBeVisible();
  }

  async isMarkedAllNotificationAsReadMessage() {
    await expect(this.markedAllNotificationAsReadMessage).toBeVisible();
  }

  async clickOnModalAcceptButton() {
    await this.feedbackBannerAcceptButton.click();
  }

  async checkSubscriptionName(name) {
    await expect(this.subscriptionName).toHaveText(name);
  }

  async openRecentTab() {
    await this.recentTab.click();
  }

  async openDeletedTab() {
    await this.deletedTab.click();
  }

  async isRestoreAlertMessageVisible(name) {
    const alertMessage = this.alertMessage.getByText(
      `${name} has been successfully restored.`,
    );
    await expect(
      this.alertMessage,
      `"${name} has been successfully restored." message is visible`,
    ).toBeVisible();
  }

  async isDeleteAlertMessageVisible(name) {
    const alertMessage = this.alertMessage.getByText(
      `${name} has been successfully deleted.`,
    );
    await expect(
      this.alertMessage,
      `"${name} has been successfully deleted." message is visible`,
    ).toBeVisible();
  }

  async isSearchResultMessageVisible(name, timeout = 5000) {
    const resultText = this.searchTextMessage.getByText(
      `No matches found for “${name}“`,
    );

    await expect(
      resultText,
      `"No matches found for ${name}" is visible`,
    ).toBeVisible({ timeout });
  }

  async isDeletedTabNotVisible() {
    await expect(this.deletedTab, `DELETED tab is NOT visible`).not.toBeVisible();
  }

  async isDeletingLibraryWarningVisible(expectedCount, expectedText) {
    await expect(this.deletedSharedElementList).toHaveCount(expectedCount);

    const items = this.deletedSharedElementList;

    for (let i = 0; i < expectedCount; i++) {
      await expect(items.nth(i)).toContainText(expectedText);
    }
  }

  async clickShiftAndSelectFilesByName(fileNames) {
    await this.page.keyboard.down('Shift');

    for (const fileName of fileNames) {
      await this.getFileButtonByName(fileName).click();
    }

    await this.page.keyboard.up('Shift');
  }

  // Layout view option is saved per browser session and across teams
  async switchLayoutView(viewType) {
    switch (viewType) {
      case 'List View':
        await this.layoutListViewButton.click();
        break;
      case 'Grid View':
        await this.layoutGridViewButton.click();
        break;
    }
  }

  async hasFileTileListClass() {
    await expect(this.fileTile.first(), `File item has list view class`).toHaveClass(
      /list-item/,
    );
  }

  async isFileItemDateVisible() {
    await expect(
      this.dashboardFilesItemDate.first(),
      `File item date is visible`,
    ).toBeVisible();
  }

  async isFileOptionsMenuButtonVisible() {
    await expect(
      this.fileOptionsMenuButton,
      `File options menu button is visible`,
    ).toBeVisible();
  }

  async isFileOptionsMenuVisible() {
    await expect(this.fileOptionsMenu, `File options menu is visible`).toBeVisible();
  }
};
