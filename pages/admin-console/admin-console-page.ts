import { MemberProfileComponent } from '@pages/admin-console/member-profile-component';
import { type Locator, type Page, type Response, expect } from '@playwright/test';
import { BasePage } from '../base-page';

/**
 * Named user-menu item labels, for typed use with
 * AdminConsolePage.isUserMenuItemVisible()/hoverUserMenuItem() instead of
 * hardcoding text in each test. Two entries (AboutPenpot, VersionNotes) are
 * regexes rather than plain strings — both embed the current Penpot version
 * number (e.g. "About Penpot 2.18.0"), which will drift on every release.
 */
export const AdminConsoleUserMenuItem = {
  YourAccount: 'Your account',
  DownloadUsageReport: 'Download usage report',
  HelpAndLearning: 'Help & Learning',
  CommunityAndContributions: 'Community & Contributions',
  AboutPenpot: /^About Penpot/,
  Logout: 'Logout',
  // "Help & Learning" submenu
  HelpCenter: 'Help Center',
  LearningCenter: 'Learning Center',
  PenpotHub: 'Penpot Hub',
  GiveFeedback: 'Give Feedback',
  // "Community & Contributions" submenu — Community needs the exact-match
  // regex since a plain substring also matches its own parent trigger item,
  // "Community & Contributions".
  GithubRepository: 'Github repository',
  Community: /^Community$/,
  // "About Penpot" submenu
  VersionNotes: /^Version .+ notes$/,
  PenpotChangelog: 'Penpot Changelog',
  TermsOfService: 'Terms of service',
} as const;

export type AdminConsoleUserMenuItemName =
  (typeof AdminConsoleUserMenuItem)[keyof typeof AdminConsoleUserMenuItem];

/**
 * Column position (0-indexed) in the Teams tab's table, for typed use with
 * AdminConsolePage's getTeamsTableCell()-based methods instead of a magic
 * number in each test. This table has 7 columns, including a "Last
 * activity" column at the end.
 */
export enum TeamsTableColumn {
  Team = 0,
  Created = 1,
  Owner = 2,
  Projects = 3,
  Files = 4,
  Members = 5,
  LastActivity = 6,
}

/**
 * Column position (0-indexed) in the People tab's table, for typed use with
 * AdminConsolePage's getPeopleTableCell()-based methods instead of a magic
 * number in each test.
 */
export enum PeopleTableColumn {
  User = 0,
  Role = 1,
  DateAdded = 2,
  Teams = 3,
  Attributes = 4,
  Actions = 5,
}

/**
 * Column position (0-indexed) in the Pending tab's table, for typed use
 * with AdminConsolePage's getPendingTableCell()-based methods. The 3rd
 * column has no header text at all — just each row's Cancel button.
 */
export enum PendingTableColumn {
  User = 0,
  DateAdded = 1,
  Actions = 2,
}

/**
 * Covers the Admin Console app section itself (/admin-console/...) —
 * organization management once you're already inside it: the welcome/empty
 * state (reachable either by navigating there directly with no org yet, or
 * by landing there after a successful Enterprise checkout), and (as more
 * cases get automated) the People tab (members, pending invites, invite
 * modal), Teams tab, Advanced Permissions, and SSO Config.
 *
 * The dashboard-side entry points into Enterprise (the "+ Create org"
 * sidebar button, the sidebar promo widget, the org switcher dropdown) live
 * in OrganizationPage instead. Note the "Unlock Enterprise features" modal
 * and the "Create organization" naming modal are NOT necessarily shared
 * between the two: the Admin Console's own Enterprise modal
 * is a genuinely different component from the dashboard's (different title
 * capitalization, different CTA text — "Try 14 days for free" here vs "Try
 * it free for 14 days" there — and no activation-code link at all here) —
 * hence its own locators below rather than reusing OrganizationPage's. The
 * naming modal, by contrast, IS the same shared component in both places
 * (confirmed by PENPOT-3235/3236 and this file's own case both working
 * through OrganizationPage.createOrganization() unchanged).
 */
export class AdminConsolePage extends BasePage {
  // Welcome / empty state — shown right after a successful Enterprise
  // checkout, before the profile owns any organization yet
  readonly welcomeCreateOrganizationButton: Locator;
  readonly goToFilesLink: Locator;

  // Admin Console's own "Unlock Enterprise Features" modal — see the class
  // doc comment for why this isn't shared with OrganizationPage's version.
  readonly tryItFreeButton: Locator;
  readonly currentPlanLink: Locator;

  // Organization settings modal (gear icon, top-right of the Admin Console
  // header) — rename/delete organization.
  readonly settingsButton: Locator;
  readonly settingsModal: Locator;
  readonly organizationInfoNavItem: Locator;
  readonly deleteOrganizationNavItem: Locator;
  readonly orgNameInput: Locator;
  readonly orgCreatedDateText: Locator;
  readonly saveChangesButton: Locator;
  readonly settingsSavedMessage: Locator;
  readonly settingsModalCloseButton: Locator;

  // Organization logo — same settings modal, its own file input (confirmed
  // live: no visible text, only an aria-label). The logo
  // image itself always carries the organization's name as its alt text
  // once one has been chosen (default placeholder avatar has alt=""), both
  // for the instant local blob: preview (before Save changes) and the real
  // uploaded asset URL (after) — same locator serves both checks.
  readonly orgLogoUploadInput: Locator;

  // "Delete organization" flow — this has TWO different
  // shapes depending on what's actually at stake: (1) the nav item above
  // swaps the modal's right-hand content to an explanation panel with its
  // OWN "Delete organization" button (same text, different button —
  // disambiguated below by DOM order, nav item first); (2a) for an org with
  // no teams/files, clicking that button deletes immediately — no further
  // dialog; (2b) for an org with at least one team/file, it instead opens a
  // SEPARATE "Are you sure?" overlay with the real affected-counts text and
  // an expandable "Affected teams" list, whose own "Delete organization"
  // button is the one that actually deletes.
  readonly deleteOrgExplanationConfirmButton: Locator;
  readonly deleteOrgConfirmDialog: Locator;
  readonly deleteOrgAffectedCountsText: Locator;
  readonly deleteOrgAffectedTeamsToggle: Locator;
  readonly deleteOrgFinalConfirmButton: Locator;
  readonly orgDeletedToast: Locator;
  readonly pageNotFoundHeading: Locator;
  readonly pageNotFoundText: Locator;
  readonly backToHomeButton: Locator;

  // Admin Console's own org switcher (top-left, next to the org name) — a
  // different component from OrganizationPage's dashboard-sidebar switcher:
  // its items are role="menuitemradio" (with a checkmark for
  // the current org), not role="menuitem".
  readonly orgSwitcherButton: Locator;
  readonly orgSwitcherItem: Locator;
  readonly createOrganizationSwitcherItem: Locator;

  // Bottom-left user menu (account/help/logout). No stable testid or class
  // exists to key off (same generic Tailwind utility classes
  // as everything else in this design system) — matching its "Demo User ..."
  // display name is reliable instead, since this suite only ever runs as a
  // demo profile (see the file's own fixture comment above).
  readonly userMenuButton: Locator;
  readonly userMenuItem: Locator;
  readonly logoutMenuItem: Locator;

  // Advanced Permissions tab (sidebar nav item) — its own page object,
  // AdvancedPermissionsPage, covers everything past the click itself.
  readonly advancedPermissionsNavLink: Locator;
  readonly attributesNavLink: Locator;

  // Teams tab (sidebar nav item) — a table listing every team in the org,
  // one row per team, 7 columns (see TeamsTableColumn).
  readonly teamsNavLink: Locator;
  readonly teamsTable: Locator;
  readonly teamsEmptyState: Locator;

  // People tab (sidebar nav item) — where the invitePeopleButton et al.
  // below actually live; not visible from the Teams tab. Its own table (one
  // row per org member, 6 columns — see PeopleTableColumn), scoped by its
  // "People" accessible name (its <caption>) so a stale Teams table
  // lingering mid-transition can't be mistaken for it, and vice versa.
  readonly peopleNavLink: Locator;
  readonly peopleTable: Locator;
  /** Panel opened by clicking a member's row (see `openMemberProfile()`). */
  readonly memberProfile: MemberProfileComponent;

  // People tab's "invite to the organization" modal — org-level invites,
  // distinct from a single team's own invite flow (TeamPage's), which
  // still works once a team belongs to an org — either kind adds the person to both.
  readonly invitePeopleButton: Locator;
  readonly invitePeopleEmailInput: Locator;
  readonly sendInviteButton: Locator;

  // Pending tab (People's sibling tab) — a table of not-yet-accepted
  // invitations, one row per invitee, 3 columns (see PendingTableColumn;
  // the 3rd has no header text, just each row's Cancel button). Confirmed
  // live the Cancel button only becomes visible on hovering its row.
  readonly pendingTab: Locator;
  readonly pendingTable: Locator;

  // Only shown when the target belongs to at least one team.
  readonly removeMemberConfirmButton: Locator;

  // Teams row's "Team options" menu and its "Move to another org" dialog
  // (destinations: the user's own orgs, minus the team's current one).
  readonly moveTeamMenuItem: Locator;
  readonly removeTeamFromOrgMenuItem: Locator;
  readonly moveTeamDialog: Locator;
  readonly moveTeamDestinations: Locator;
  readonly moveTeamCancelButton: Locator;
  readonly moveTeamSubmitButton: Locator;

  // Same row menu's "Remove from org" confirmation dialog.
  readonly removeTeamDialog: Locator;
  readonly removeTeamConfirmButton: Locator;

  constructor(page: Page) {
    super(page);

    this.welcomeCreateOrganizationButton = page.getByRole('button', {
      name: 'Create organization',
    });
    this.goToFilesLink = page.getByRole('link', { name: 'Go to Files' });

    this.tryItFreeButton = page.getByRole('button', {
      name: 'Try 14 days for free',
    });
    this.currentPlanLink = page.getByRole('link', {
      name: 'See my current plan',
    });

    this.settingsButton = page.getByRole('button', { name: 'Settings' });
    // Scoped by its own "Organization info" nav item text — the generic
    // `[class*="fixed inset-0"]` overlay wrapper this modal uses is shared
    // by unrelated overlays too, so it's not enough alone.
    this.settingsModal = page
      .locator('[class*="fixed inset-0"]')
      .filter({ hasText: 'Organization info' });
    this.organizationInfoNavItem = this.settingsModal.getByRole('button', {
      name: 'Organization info',
    });
    this.deleteOrganizationNavItem = this.settingsModal
      .getByRole('button', { name: 'Delete organization' })
      .first();
    this.orgNameInput = page.getByLabel('Organization name', { exact: true });
    this.orgCreatedDateText = this.settingsModal.getByText(/^Created /);
    this.saveChangesButton = this.settingsModal.getByRole('button', {
      name: 'Save changes',
    });
    this.settingsSavedMessage = page.getByText('Your changes were saved.');
    this.settingsModalCloseButton = this.settingsModal.getByRole('button', {
      name: 'Close dialog',
    });
    this.orgLogoUploadInput = page.getByLabel('Upload avatar');

    // Same "Delete organization" text as deleteOrganizationNavItem above —
    // `.last()` reliably gets this one since the nav item always precedes
    // it in DOM order.
    this.deleteOrgExplanationConfirmButton = this.settingsModal
      .getByRole('button', { name: 'Delete organization' })
      .last();
    this.deleteOrgConfirmDialog = page
      .locator('[class*="fixed inset-0"]')
      .filter({ hasText: 'Are you sure?' });
    this.deleteOrgAffectedCountsText =
      this.deleteOrgConfirmDialog.getByText(/will be affected/);
    this.deleteOrgAffectedTeamsToggle =
      this.deleteOrgConfirmDialog.getByText('Affected teams');
    this.deleteOrgFinalConfirmButton = this.deleteOrgConfirmDialog.getByRole(
      'button',
      { name: 'Delete organization' },
    );
    this.orgDeletedToast = page.getByText(/has been deleted\.$/);

    this.pageNotFoundHeading = page.getByText('404', { exact: true });
    this.pageNotFoundText = page.getByText("This page doesn't exist", {
      exact: true,
    });
    this.backToHomeButton = page.getByRole('button', {
      name: 'Back to home',
      exact: true,
    });

    this.orgSwitcherButton = page.getByRole('button', {
      name: 'Switch organization',
    });
    this.orgSwitcherItem = page.getByRole('menuitemradio');
    this.createOrganizationSwitcherItem = this.orgSwitcherItem.filter({
      hasText: 'Create organization',
    });

    // Anchored: each People row has a "User options for Demo User ..." button too
    this.userMenuButton = page.getByRole('button', { name: /^Demo User/ });
    this.userMenuItem = page.getByRole('menuitem');
    this.logoutMenuItem = this.userMenuItem.filter({ hasText: 'Logout' });

    this.advancedPermissionsNavLink = page.getByRole('link', {
      name: 'Advanced Permissions',
    });
    this.attributesNavLink = page.getByRole('link', { name: 'Attributes' });
    this.teamsNavLink = page.getByRole('link', { name: 'Teams' });
    this.teamsTable = page.getByRole('table', { name: 'Teams' });
    this.teamsEmptyState = page.getByText('There are no teams yet');
    this.peopleNavLink = page.getByRole('link', { name: 'People' });
    this.peopleTable = page.getByRole('table', { name: 'People' });
    this.memberProfile = new MemberProfileComponent(
      page,
      page.getByRole('complementary', { name: / profile$/ }),
    );

    // `.first()` — there are 2 identically-labelled "Invite
    // people" buttons when the People tab is in its empty state (the toolbar
    // one, and the empty-state hero's own copy); the toolbar one is always
    // present regardless of state, the hero one only when there are no
    // members/pending invites yet.
    this.invitePeopleButton = page
      .getByRole('button', { name: 'Invite people' })
      .first();
    this.invitePeopleEmailInput = page.getByPlaceholder(
      'Emails, separated by a comma',
    );
    // The label itself changes with the count: "Send invite"
    // for a single address, "Send N invites" (plural, with the number) for
    // more than one — one regex covers both rather than two locators.
    this.sendInviteButton = page.getByRole('button', {
      name: /^Send( \d+)? invites?$/,
    });

    this.pendingTab = page.getByRole('tab', { name: /^Pending/ });
    this.pendingTable = page.getByRole('table');

    this.removeMemberConfirmButton = page.getByRole('button', {
      name: 'Remove user',
    });

    this.moveTeamMenuItem = page.getByRole('menuitem', {
      name: 'Move to another org',
    });
    this.removeTeamFromOrgMenuItem = page.getByRole('menuitem', {
      name: 'Remove from org',
    });
    this.moveTeamDialog = page.getByRole('dialog').filter({
      has: page.getByRole('heading', {
        name: /to another of your organizations\?$/,
      }),
    });
    this.moveTeamDestinations = this.moveTeamDialog.getByRole('radio');
    this.moveTeamCancelButton = this.moveTeamDialog.getByRole('button', {
      name: 'Cancel',
    });
    this.moveTeamSubmitButton = this.moveTeamDialog.getByRole('button', {
      name: 'Move team',
    });
    this.removeTeamDialog = page.getByRole('dialog').filter({
      has: page.getByRole('button', { name: 'Remove from organization' }),
    });
    this.removeTeamConfirmButton = this.removeTeamDialog.getByRole('button', {
      name: 'Remove from organization',
    });
  }

  /* -------------------------------------------------
   * Locator helpers
   * ------------------------------------------------- */

  /**
   * Matches a user-menu item (top-level or, once its parent submenu item has
   * been hovered, one of its children) by its visible text — same item type
   * for both, hovering a submenu trigger just adds more
   * `role="menuitem"` elements to the same flat list, not a nested one.
   */
  private getUserMenuItemByName(name: AdminConsoleUserMenuItemName): Locator {
    return this.userMenuItem.filter({ hasText: name });
  }

  private getTeamsTableRow(teamName: string): Locator {
    return this.teamsTable.getByRole('row').filter({ hasText: teamName });
  }

  private getTeamsTableCell(teamName: string, column: TeamsTableColumn): Locator {
    return this.getTeamsTableRow(teamName).getByRole('cell').nth(column);
  }

  /** Matches by label rather than the radio itself — the real <input> is
   * visually hidden, so the label is what actually takes the click. */
  private getMoveTeamDestinationLabel(orgName: string): Locator {
    return this.moveTeamDialog.locator('label').filter({ hasText: orgName });
  }

  private getPeopleTableRow(memberName: string): Locator {
    return this.peopleTable.getByRole('row').filter({ hasText: memberName });
  }

  private getPeopleTableCell(
    memberName: string,
    column: PeopleTableColumn,
  ): Locator {
    return this.getPeopleTableRow(memberName).getByRole('cell').nth(column);
  }

  private getPendingTableRow(email: string): Locator {
    return this.pendingTable.getByRole('row').filter({ hasText: email });
  }

  private getPendingTableCell(email: string, column: PendingTableColumn): Locator {
    return this.getPendingTableRow(email).getByRole('cell').nth(column);
  }

  /* -------------------------------------------------
   * Actions
   * ------------------------------------------------- */

  async clickWelcomeCreateOrganizationButton() {
    await this.welcomeCreateOrganizationButton.click();
  }

  /** "Go to Files" first renders as a bare link to the dashboard root, and
   * only gets the org's team-id once the org data loads — clicked before
   * that, it lands on the personal team, outside any org. Then waits until
   * the dashboard is inside `orgName` (its name shows in the org/team
   * switcher), so a team created next isn't created outside the org. */
  async goToFiles(orgName: string) {
    await expect(
      this.goToFilesLink,
      '"Go to Files" links to a team of the current organization',
    ).toHaveAttribute('href', /team-id=/);
    await this.goToFilesLink.click();
    await expect(
      this.page.getByRole('button', { name: orgName }),
      `Dashboard is inside organization "${orgName}"`,
    ).toBeVisible();
  }

  async openAdvancedPermissionsTab() {
    // Right after switching or creating an org, the sidebar link can still
    // point to the previous org, so wait for it to match the current one.
    const orgPath = new URL(this.page.url()).pathname.match(
      /^\/admin-console\/organization\/[^/]+\/[^/]+/,
    )?.[0];
    if (orgPath) {
      await expect(
        this.advancedPermissionsNavLink,
        'Advanced Permissions link points to the current organization',
      ).toHaveAttribute('href', `${orgPath}/permissions`);
    }
    await this.advancedPermissionsNavLink.click();
    await expect(this.page, 'On the Advanced Permissions tab').toHaveURL(
      /\/permissions$/,
    );
  }

  /**
   * Opens an organization's Admin Console by its URL, optionally on one of its
   * sections. A fresh load, so it never shows another organization's cached
   * data, unlike the org switcher.
   *
   * @param organization - The organization's id, slug and name.
   * @param section - Section path to open, e.g. 'attributes' (default: none,
   * the organization's landing page).
   */
  async gotoOrganization(
    organization: { id: string; slug: string; name: string },
    section = '',
  ) {
    const orgPath = `/admin-console/organization/${organization.slug}/${organization.id}`;
    await this.page.goto(section ? `${orgPath}/${section}` : orgPath);
    await this.isDisplayingOrganization(organization.name);
  }

  /** Opens the Attributes tab from the sidebar and waits for its URL. */
  async openAttributesTab() {
    await this.attributesNavLink.click();
    await expect(this.page, 'On the Attributes tab').toHaveURL(/\/attributes$/);
  }

  async openTeamsTab() {
    await this.teamsNavLink.click();
    await expect(this.page, 'On the Teams tab').toHaveURL(/\/teams$/);
    await expect(
      this.teamsTable.or(this.teamsEmptyState),
      'Teams tab has finished rendering',
    ).toBeVisible();
  }

  async openPeopleTab() {
    await this.peopleNavLink.click();
    await expect(
      this.invitePeopleButton,
      '"Invite people" button is visible on the People tab',
    ).toBeVisible();
  }

  /**
   * Opens a member's profile panel by clicking their row in the People table.
   * Retries the click, which can be dropped right after the tab renders.
   * @param memberName Member's display name, e.g. 'User2'.
   */
  async openMemberProfile(memberName: string) {
    const heading = this.memberProfile.root.getByRole('heading', {
      name: memberName,
      exact: true,
    });
    await expect(async () => {
      if (!(await heading.isVisible())) {
        await this.getPeopleTableCell(memberName, PeopleTableColumn.User).click();
      }
      await expect(heading, `"${memberName}" profile is open`).toBeVisible({
        timeout: 2000,
      });
    }).toPass({ timeout: 15000 });
  }

  /**
   * Checks whether a confirmation dialog or a message (toast) is on the page.
   * @param visible Whether one should be visible (default true).
   */
  async checkConfirmationIsVisible(visible = true) {
    const dialog = this.page
      .getByRole('dialog')
      .or(this.page.getByRole('alertdialog'));
    // Toasts render inside the page's (otherwise empty) "log" live regions
    const message = this.page
      .getByRole('alert')
      .or(this.page.getByRole('log').filter({ hasText: /\S/ }));
    if (visible) {
      await expect(
        dialog.or(message).first(),
        'A confirmation dialog or message is shown',
      ).toBeVisible();
      return;
    }
    // A count of 0 passes at once: callers check after the UI has applied the
    // change, which only happens once the server answers, so a toast would be there.
    await expect(dialog, 'No confirmation dialog is shown').toHaveCount(0);
    await expect(message, 'No message is shown').toHaveCount(0);
  }

  /** Types one email into the invite modal's input and confirms it with
   * Enter, adding it to the list of addresses to invite — does not send
   * anything by itself. Assumes the invite modal is already open.
   *
   * Waits for the email's chip before returning, and types it again if the
   * Enter was lost, so the next email isn't typed over an unconfirmed one. */
  async addEmailToInviteList(email: string) {
    const chipRemoveButton = this.page.getByRole('button', {
      name: `Remove ${email}`,
      exact: true,
    });
    await expect(async () => {
      if (await chipRemoveButton.isVisible()) return;
      await this.invitePeopleEmailInput.fill(email);
      await this.invitePeopleEmailInput.press('Enter');
      await expect(chipRemoveButton).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 15000 });
  }

  /** Sends every email currently in the invite list. Assumes the invite
   * modal is already open with at least one address added. */
  async sendInvites() {
    await this.sendInviteButton.click();
  }

  /** Opens the "Invite people" modal — self-healing (retries the click)
   * since clicking it right after a fresh navigation can silently no-op if
   * React's handler hasn't attached yet (same race as openSettings()/acceptCookie()). */
  async openInvitePeopleModal() {
    await expect(async () => {
      await this.invitePeopleButton.click();
      await expect(
        this.invitePeopleEmailInput,
        '"Invite people" modal is open',
      ).toBeVisible({ timeout: 5000 });
    }).toPass({ timeout: 30000 });
  }

  /** Invites one or more emails to the organization (People tab) — pending
   * invitations, not existing members. Navigates to the People tab first,
   * since invitePeopleButton et al. aren't visible from other tabs. */
  async invitePersonToOrganization(emails: string | string[]) {
    await this.openPeopleTab();
    await this.openInvitePeopleModal();
    for (const email of Array.isArray(emails) ? emails : [emails]) {
      await this.addEmailToInviteList(email);
    }
    await this.sendInvites();
  }

  /** Self-healing — same hydration race as openOrgSwitcher()/openSettings()
   * when clicked right after openPeopleTab(). Checked via `aria-selected`,
   * not `pendingTable`'s visibility: that locator is identical to
   * `peopleTable`, so it stays visible even while Members is still active. */
  async openPendingTab() {
    await expect(async () => {
      if ((await this.pendingTab.getAttribute('aria-selected')) !== 'true') {
        await this.pendingTab.click();
      }
      await expect(this.pendingTab, 'Pending tab is the active one').toHaveAttribute(
        'aria-selected',
        'true',
        { timeout: 2000 },
      );
    }).toPass({ timeout: 15000 });
  }

  /** Opens a Teams table row's "Team options" menu — its button only shows
   * on row hover. Self-healing, same hydration race as openPendingTab(). */
  async openTeamOptionsMenu(teamName: string) {
    const row = this.getTeamsTableRow(teamName);
    await expect(async () => {
      await row.hover();
      await row
        .getByRole('button', { name: `Team options for ${teamName}` })
        .click();
      await expect(
        this.moveTeamMenuItem,
        `"Team options" menu for "${teamName}" is open`,
      ).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
  }

  async openMoveTeamDialog(teamName: string) {
    await this.openTeamOptionsMenu(teamName);
    await this.moveTeamMenuItem.click();
    await expect(
      this.moveTeamDialog,
      `"Move ${teamName} to another org" dialog is open`,
    ).toBeVisible();
  }

  async selectMoveTeamDestination(orgName: string) {
    await this.getMoveTeamDestinationLabel(orgName).click();
  }

  async cancelMoveTeam() {
    await this.moveTeamCancelButton.click();
    await expect(this.moveTeamDialog, 'Move team dialog is closed').toBeHidden();
  }

  /** Confirms the move and waits for its "<team> moved to <org>" toast. */
  async confirmMoveTeam(teamName: string, orgName: string) {
    await this.moveTeamSubmitButton.click();
    await expect(
      this.page.getByText(`${teamName} moved to ${orgName}`, { exact: true }),
      `"${teamName} moved to ${orgName}" toast is shown`,
    ).toBeVisible();
  }

  async openRemoveTeamFromOrgDialog(teamName: string) {
    await this.openTeamOptionsMenu(teamName);
    await this.removeTeamFromOrgMenuItem.click();
    await expect(
      this.removeTeamDialog,
      `"Remove ${teamName} from the organization" dialog is open`,
    ).toBeVisible();
  }

  async confirmRemoveTeamFromOrg() {
    await this.removeTeamConfirmButton.click();
    await expect(this.removeTeamDialog, 'Remove team dialog is closed').toBeHidden();
  }

  /** Opens the confirmation dialog for canceling one pending invitation —
   * the row's own Cancel button only becomes visible on
   * hover, and the dialog names the invitee by email. Assumes the Pending
   * tab is already open. */
  async openCancelPendingInvitationDialog(email: string) {
    const row = this.getPendingTableRow(email);
    await row.hover();
    await row.getByRole('button', { name: 'Cancel' }).click();
    await expect(
      this.page.getByText(`Cancel the invitation to ${email}?`),
      `Cancel-invitation dialog names "${email}"`,
    ).toBeVisible();
  }

  /** Confirms canceling the invitation from the already-open dialog. */
  async confirmCancelPendingInvitation() {
    await this.page
      .getByRole('button', { name: 'Cancel the invitation', exact: true })
      .click();
    await expect(
      this.page.getByText(
        'The user will no longer be able to join your organization.',
      ),
      'Invitation-canceled message is shown',
    ).toBeVisible();
  }

  /**
   * Reads the id of the organization the Admin Console shows from its URL
   * (/admin-console/organization/{slug}/{id}/…).
   * @returns The organization's id.
   */
  getOrganizationId(): string {
    const id = new URL(this.page.url()).pathname.split('/')[4];
    if (!id) throw new Error(`No organization id in ${this.page.url()}`);
    return id;
  }

  /** The current profile's display name (e.g. "Demo User <uuid>"), stripped
   * of the leading avatar-initials text ("DU") userMenuButton's raw text
   * also includes. */
  async getUserName(): Promise<string> {
    const rawText = (await this.userMenuButton.textContent()) ?? '';
    return rawText.replace(/^\w{2}\n?/, '').trim();
  }

  async clickTryItFreeButton() {
    await this.tryItFreeButton.click();
  }

  /**
   * Opens the organization settings modal. Retries the click if the modal
   * doesn't appear — this is occasionally needed right after
   * a fresh full-page navigation straight into the Admin Console (e.g. via
   * page.goto(adminConsoleUrl)): the button is visibly actionable before its
   * click handler has actually finished attaching, so an isolated click can
   * silently do nothing once in a while.
   */
  async openSettings() {
    await expect(async () => {
      await this.settingsButton.click();
      await expect(
        this.settingsModal,
        'Organization settings modal is visible after clicking Settings',
      ).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
  }

  async closeSettingsModal() {
    await this.settingsModalCloseButton.click();
    await expect(
      this.settingsModal,
      'Organization settings modal is closed',
    ).not.toBeVisible();
  }

  /**
   * Fills the org name field and saves. Leaves the modal open afterward
   * (showing the "Your changes were saved." message) — the
   * modal does NOT auto-close on save, call closeSettingsModal() after if
   * you need to interact with the page behind it.
   */
  async renameOrganization(newName: string) {
    await this.orgNameInput.fill(newName);
    await this.saveChangesButton.click();
    await expect(
      this.settingsSavedMessage,
      'Rename success message is shown after saving',
    ).toBeVisible();
  }

  /** Selects a local image file for the org logo — this
   * shows an instant local preview (no upload yet, Save changes only
   * becomes enabled at this point); nothing is actually saved until
   * saveSettingsChanges() is called separately. */
  async uploadOrgLogo(filePath: string) {
    await this.orgLogoUploadInput.setInputFiles(filePath);
  }

  /** Clicks Save changes and waits for the same "Your changes were saved."
   * message renameOrganization() uses — this settings modal has one shared
   * Save changes button/toast for both the name and the logo. */
  async saveSettingsChanges() {
    await this.saveChangesButton.click();
    await expect(
      this.settingsSavedMessage,
      'Success message is shown after saving',
    ).toBeVisible();
  }

  /** Opens the org switcher unless already open. Retries because an early click can
   * open the user menu instead (hydration race), so that menu is closed first. */
  async openOrgSwitcher() {
    await expect(async () => {
      if (await this.userMenuItem.first().isVisible()) {
        await this.page.keyboard.press('Escape');
      }
      if (!(await this.orgSwitcherItem.first().isVisible())) {
        await this.orgSwitcherButton.click();
      }
      await expect(
        this.orgSwitcherItem.first(),
        'Org switcher dropdown items are visible after opening it',
      ).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
  }

  /** Opens the org switcher and picks the given org. */
  async switchToOrg(orgName: string) {
    await this.openOrgSwitcher();
    await this.orgSwitcherItem.filter({ hasText: orgName }).click();
  }

  async openUserMenu() {
    await this.userMenuButton.click();
    await expect(
      this.userMenuItem.first(),
      'User menu items are visible after opening it',
    ).toBeVisible();
  }

  async clickLogout() {
    await this.logoutMenuItem.click();
  }

  /** Hovers a top-level submenu trigger (e.g. AdminConsoleUserMenuItem.HelpAndLearning)
   * to reveal its children in the same flat menuitem list. */
  async hoverUserMenuItem(name: AdminConsoleUserMenuItemName) {
    await this.getUserMenuItemByName(name).hover();
  }

  /** Opens the user menu and clicks Logout. Leaves the assertion of where
   * this lands (the login page) to the caller, via LoginPage. */
  async logout() {
    await this.openUserMenu();
    await this.clickLogout();
  }

  /** Opens the explanation panel ("What happens if you delete..."). */
  async openDeleteOrganizationPanel() {
    await this.deleteOrganizationNavItem.click();
    await expect(
      this.deleteOrgExplanationConfirmButton,
      'Delete-organization explanation panel is open',
    ).toBeVisible();
  }

  /**
   * Clicks the explanation panel's own confirm button. This
   * does NOT reliably open the "Are you sure?" dialog — for an org with
   * nothing at stake (no teams/files) it deletes immediately instead, right
   * here. No assertion on what happens next; callers that need the dialog
   * (because they know the org has a team/file) should assert
   * deleteOrgConfirmDialog's visibility themselves, or use
   * deleteOrganization() which handles either outcome.
   */
  async clickDeleteOrganizationExplanationConfirm() {
    await this.deleteOrgExplanationConfirmButton.click();
  }

  async expandAffectedTeams() {
    await this.deleteOrgAffectedTeamsToggle.click();
  }

  /** Clicks the "Are you sure?" dialog's own final confirm button. */
  async confirmDeleteOrganization() {
    await this.deleteOrgFinalConfirmButton.click();
    await expect(
      this.orgDeletedToast,
      'Organization-deleted toast is shown after confirming',
    ).toBeVisible();
  }

  /**
   * Full delete flow, handling either shape: nav item → explanation panel's
   * confirm → (if the org has a team/file) the "Are you sure?" dialog's own
   * final confirm, otherwise the explanation panel's click already deleted
   * it. Either way, ends with the deleted toast visible. Assumes the
   * settings modal is already open (via openSettings()).
   */
  async deleteOrganization() {
    await this.openDeleteOrganizationPanel();
    await this.clickDeleteOrganizationExplanationConfirm();
    const dialogAppeared = await this.deleteOrgConfirmDialog
      .waitFor({ state: 'visible', timeout: 3000 })
      .then(() => true)
      .catch(() => false);
    if (dialogAppeared) {
      await this.confirmDeleteOrganization();
    } else {
      await expect(
        this.orgDeletedToast,
        'Organization-deleted toast is shown (explanation-panel click deleted it immediately, no team/file was at stake)',
      ).toBeVisible();
    }
  }

  /* -------------------------------------------------
   * Assertions
   * ------------------------------------------------- */

  async isSaveChangesButtonDisabled(disabled = true) {
    disabled
      ? await expect(
          this.saveChangesButton,
          '"Save changes" button is disabled',
        ).toBeDisabled()
      : await expect(
          this.saveChangesButton,
          '"Save changes" button is enabled',
        ).toBeEnabled();
  }

  async isOrgListedInSwitcher(orgName: string, listed = true) {
    const item = this.orgSwitcherItem.filter({ hasText: orgName });
    listed
      ? await expect(
          item,
          `Organization "${orgName}" is listed in the org switcher`,
        ).toBeVisible()
      : await expect(
          item,
          `Organization "${orgName}" is not listed in the org switcher`,
        ).toHaveCount(0);
  }

  /**
   * Matches /admin-console/organization/{slug}/{uuid}(/...)? URLs. The
   * trailing segment is optional — navigating straight to
   * .../organization/{slug}/{id} with no further path (no /people) is a
   * valid, real state the app leaves the URL in, not just an
   * always-redirects-to-/people shape.
   */
  async isOnOrganizationAdminConsole(orgSlug?: string) {
    const pattern = orgSlug
      ? new RegExp(`/admin-console/organization/${orgSlug}/[^/]+(/|$)`)
      : /\/admin-console\/organization\/[^/]+\/[^/]+(\/|$)/;
    await expect(
      this.page,
      orgSlug
        ? `On the Admin Console URL for organization "${orgSlug}"`
        : 'On an organization Admin Console URL',
    ).toHaveURL(pattern);
  }

  /** Matches the bare /admin-console URL (no organization in the path) —
   * this is the real state left in the URL bar both for a
   * profile with no organization yet (the welcome screen) and, more
   * generally, right after logging back in from a redirect that originated
   * there. */
  async isOnAdminConsoleRootUrl() {
    await expect(
      this.page,
      'On the bare Admin Console URL (no organization in the path)',
    ).toHaveURL(/\/admin-console\/?$/);
  }

  /**
   * Checks the org name heading itself rather than the URL — use this when
   * the URL's slug segment isn't guaranteed to self-correct (confirmed
   * live: navigating with a deliberately wrong slug but a valid org id
   * reliably resolves to the right organization's content, but doesn't
   * always rewrite the URL bar back to the real slug — inconsistent, not a
   * bug in this helper).
   */
  async isDisplayingOrganization(orgName: string) {
    // Not a semantic heading — it's a styled div, same
    // pattern as the newer Tailwind components elsewhere (no ARIA role).
    // Scoped to `main`: right after switching orgs, the closing org
    // switcher dropdown (rendered outside it) still lists the same name.
    await expect(
      this.page.getByRole('main').getByText(orgName, { exact: true }),
      `Organization "${orgName}" is the one displayed`,
    ).toBeVisible();
  }

  /** Asserts the HTTP status of a direct navigation to an Admin Console
   * URL (e.g. a non-member's org URL should resolve to a 404). */
  hasNavigationStatusCode(response: Response | null, status: number) {
    expect(
      response?.status(),
      `Admin Console navigation returns an HTTP ${status} response`,
    ).toBe(status);
  }

  async isPageNotFoundVisible() {
    await expect(this.pageNotFoundHeading, '404 page is shown').toBeVisible();
    await expect(
      this.pageNotFoundText,
      '"This page doesn\'t exist" message is shown',
    ).toBeVisible();
    await expect(
      this.backToHomeButton,
      '"Back to home" button is shown',
    ).toBeVisible();
  }

  /** Extracts {slug, orgId} from the current /admin-console/organization/... URL. */
  getOrgSlugAndIdFromUrl(): { slug: string; orgId: string } {
    const match = new URL(this.page.url()).pathname.match(
      /\/admin-console\/organization\/([^/]+)\/([^/]+)/,
    );
    if (!match) {
      throw new Error(
        `Not on an organization Admin Console URL: ${this.page.url()}`,
      );
    }
    const [, slug, orgId] = match;
    return { slug, orgId };
  }

  async isEnterpriseModalVisible(visible = true) {
    visible
      ? await expect(
          this.tryItFreeButton,
          '"Unlock Enterprise Features" modal is visible',
        ).toBeVisible()
      : await expect(
          this.tryItFreeButton,
          '"Unlock Enterprise Features" modal is not visible',
        ).not.toBeVisible();
  }

  async isCurrentPlanLinkVisible(visible = true) {
    visible
      ? await expect(
          this.currentPlanLink,
          '"See my current plan" link is visible',
        ).toBeVisible()
      : await expect(
          this.currentPlanLink,
          '"See my current plan" link is not visible',
        ).not.toBeVisible();
  }

  async isWelcomeCreateOrganizationButtonVisible(visible = true) {
    visible
      ? await expect(
          this.welcomeCreateOrganizationButton,
          'Admin Console welcome empty state shows "Create organization"',
        ).toBeVisible()
      : await expect(
          this.welcomeCreateOrganizationButton,
          'Admin Console welcome "Create organization" button is not visible',
        ).not.toBeVisible();
  }

  async isOrgNameInputValue(expectedName: string) {
    await expect(
      this.orgNameInput,
      `Name field is pre-filled with "${expectedName}"`,
    ).toHaveValue(expectedName);
  }

  async isOrgCreatedDateVisible(visible = true) {
    visible
      ? await expect(
          this.orgCreatedDateText,
          'Organization creation date is shown',
        ).toBeVisible()
      : await expect(
          this.orgCreatedDateText,
          'Organization creation date is not shown',
        ).not.toBeVisible();
  }

  async isDeleteOrgConfirmDialogVisible(visible = true) {
    visible
      ? await expect(
          this.deleteOrgConfirmDialog,
          '"Are you sure?" confirmation dialog is shown (org has a team/file at stake)',
        ).toBeVisible()
      : await expect(
          this.deleteOrgConfirmDialog,
          '"Are you sure?" confirmation dialog is not shown',
        ).not.toBeVisible();
  }

  /** Checks the "Are you sure?" dialog's affected member/team/file counts text. */
  async hasDeleteOrgAffectedCountsText(expectedText: string) {
    await expect(
      this.deleteOrgAffectedCountsText,
      'Affected member/team/file counts match the expected data',
    ).toHaveText(expectedText);
  }

  async isTeamListedInAffectedTeams(teamName: string, listed = true) {
    const item = this.deleteOrgConfirmDialog.getByText(teamName);
    listed
      ? await expect(
          item,
          `Team "${teamName}" is listed in the affected teams`,
        ).toBeVisible()
      : await expect(
          item,
          `Team "${teamName}" is not listed in the affected teams`,
        ).toHaveCount(0);
  }

  async isLogoutMenuItemVisible(visible = true) {
    visible
      ? await expect(
          this.logoutMenuItem,
          'Logout option is shown in the user menu',
        ).toBeVisible()
      : await expect(
          this.logoutMenuItem,
          'Logout option is not shown in the user menu',
        ).not.toBeVisible();
  }

  async isUserMenuItemVisible(name: AdminConsoleUserMenuItemName, visible = true) {
    const item = this.getUserMenuItemByName(name);
    visible
      ? await expect(item, `"${name}" is shown in the user menu`).toBeVisible()
      : await expect(
          item,
          `"${name}" is not shown in the user menu`,
        ).not.toBeVisible();
  }

  /** Checks the Teams table has exactly the expected columns, in order. */
  async hasExpectedTeamsTableColumns() {
    const headers = this.teamsTable.getByRole('columnheader');
    // 8th column is the unlabeled per-row actions (kebab menu) column.
    await expect(
      headers,
      'Teams table has the expected number of columns',
    ).toHaveCount(8);
    await expect(
      headers.filter({ hasText: /\S/ }),
      'Teams table has the expected labeled columns, in order',
    ).toHaveText([
      'Team',
      'Created',
      'Owner',
      'Projects',
      'Files',
      'Members',
      'Last activity',
    ]);
  }

  async isTeamListedInTeamsTable(teamName: string, listed = true) {
    const row = this.getTeamsTableRow(teamName);
    listed
      ? await expect(row, `Team "${teamName}" is listed`).toBeVisible()
      : await expect(row, `Team "${teamName}" is not listed`).toHaveCount(0);
  }

  /** Checks the Team column shows both an avatar (initials) and the team's
   * name — the avatar is a styled `aria-hidden` span with the
   * team's initials, not a real `<img>`. */
  async isTeamAvatarShownInTeamsTable(teamName: string) {
    const avatar = this.getTeamsTableCell(teamName, TeamsTableColumn.Team).locator(
      'span[aria-hidden="true"]',
    );
    await expect(
      avatar,
      `Team "${teamName}" has an avatar shown in the Team column`,
    ).toBeVisible();
  }

  /** Checks the Created column shows a standard "D Mon YYYY" date (e.g.
   * "9 Sep 2026"), not asserting the exact date — the team could have been
   * created moments before the check runs. */
  async hasStandardCreatedDateFormat(teamName: string) {
    await expect(
      this.getTeamsTableCell(teamName, TeamsTableColumn.Created),
      'Created column shows a standard "D Mon YYYY" date',
    ).toHaveText(/^\d{1,2} \w{3} \d{4}$/);
  }

  /** Checks the Owner column shows both an avatar (initials) and the given
   * owner's full name. */
  async hasTeamOwnerInTeamsTable(teamName: string, ownerName: string) {
    const ownerCell = this.getTeamsTableCell(teamName, TeamsTableColumn.Owner);
    await expect(
      ownerCell.locator('span[aria-hidden="true"]'),
      `Owner column has an avatar for "${ownerName}"`,
    ).toBeVisible();
    await expect(ownerCell, `Owner column shows "${ownerName}"`).toContainText(
      ownerName,
    );
  }

  /** Checks the Projects/Files/Members counts for a team's row. */
  async hasTeamCountsInTeamsTable(
    teamName: string,
    counts: { projects: number; files: number; members: number },
  ) {
    await expect(
      this.getTeamsTableCell(teamName, TeamsTableColumn.Projects),
      `Projects count is ${counts.projects}`,
    ).toHaveText(String(counts.projects));
    await expect(
      this.getTeamsTableCell(teamName, TeamsTableColumn.Files),
      `Files count is ${counts.files}`,
    ).toHaveText(String(counts.files));
    await expect(
      this.getTeamsTableCell(teamName, TeamsTableColumn.Members),
      `Members count is ${counts.members}`,
    ).toHaveText(String(counts.members));
  }

  async isMemberListedInPeopleTable(memberName: string, listed = true) {
    const row = this.getPeopleTableRow(memberName);
    listed
      ? await expect(row, `Member "${memberName}" is listed`).toBeVisible()
      : await expect(row, `Member "${memberName}" is not listed`).toHaveCount(0);
  }

  /** Clicks "Remove" in the row's "User options" menu — self-healing:
   * clicking right after openPeopleTab() can silently no-op, same
   * hydration race as openPendingTab()/openSettings(). No team → removed
   * immediately, verify via `isMemberListedInPeopleTable(name, false)` (no
   * reliable toast). Belongs to a team → see `isRemoveMemberDialogShown()`.
   * @param memberName Name of the member, as shown in their row. */
  async removeMemberFromPeopleTable(memberName: string) {
    const row = this.getPeopleTableRow(memberName);
    const removeMenuItem = this.page.getByRole('menuitem', {
      name: 'Remove',
      exact: true,
    });
    await expect(async () => {
      if (!(await removeMenuItem.isVisible())) {
        await row.getByRole('button', { name: /^User options for/ }).click();
      }
      await removeMenuItem.click({ timeout: 2000 });
      // Matches isRemoveMemberDialogShown()'s own 15000ms — a shorter wait
      // here would misread a genuinely slow (but real) dialog render as "no
      // effect" and re-click, risking a duplicate remove action.
      const acted = await Promise.race([
        this.removeMemberConfirmButton
          .waitFor({ state: 'visible', timeout: 15000 })
          .then(() => true)
          .catch(() => false),
        row
          .waitFor({ state: 'detached', timeout: 15000 })
          .then(() => true)
          .catch(() => false),
      ]);
      if (!acted) {
        throw new Error(`Remove action for "${memberName}" had no visible effect`);
      }
    }).toPass({ timeout: 45000 });
  }

  /** Body text differs by case: sole team member warns of deletion,
   * otherwise it's a plain "removed from all teams" notice. */
  async isRemoveMemberDialogShown(memberName: string, bodyText: string) {
    // Deciding dialog-vs-immediate-removal needs a backend team-membership
    // check first — can outrun the default timeout under CI load.
    await expect(
      this.page.getByRole('heading', {
        name: `Remove ${memberName} from the organization?`,
      }),
      `Remove-member confirmation dialog for "${memberName}" is shown`,
    ).toBeVisible({ timeout: 15000 });
    await expect(
      this.page.getByText(bodyText, { exact: true }),
      `Remove-member dialog body is "${bodyText}"`,
    ).toBeVisible();
  }

  /** Confirms the remove-member dialog and waits for its success message. */
  async confirmRemoveMember(memberName: string) {
    await this.removeMemberConfirmButton.click();
    await expect(
      this.page.getByText(`${memberName} has been removed`),
      `"${memberName} has been removed" message is shown`,
    ).toBeVisible();
  }

  /** Checks the Teams column count for a member's row in the People table
   * (e.g. after deleting one of their teams, this should drop). */
  async hasMemberTeamsCountInPeopleTable(memberName: string, count: number) {
    await expect(
      this.getPeopleTableCell(memberName, PeopleTableColumn.Teams),
      `Teams count for "${memberName}" is ${count}`,
    ).toHaveText(String(count));
  }

  /** Checks a chosen org logo is shown — matched by alt text (the org's own
   * name), which the image only carries once a real logo has been chosen;
   * the untouched default placeholder avatar has alt="". Works both for the
   * instant local preview (before Save changes) and the real uploaded
   * image (after) — same alt text either way. */
  async isOrgLogoShown(orgName: string, visible = true) {
    const logo = this.page.getByAltText(orgName, { exact: true }).first();
    visible
      ? await expect(logo, `Logo for "${orgName}" is shown`).toBeVisible()
      : await expect(logo, `Logo for "${orgName}" is not shown`).not.toBeVisible();
  }

  /** Checks whether an email appears anywhere in the invite modal's own
   * list of addresses to invite (before sending) — not the Pending tab's
   * table, which only reflects invitations that have actually been sent. */
  async isEmailInInviteList(email: string, listed = true) {
    const item = this.page.getByText(email, { exact: true });
    listed
      ? await expect(item, `"${email}" is in the invite list`).toBeVisible()
      : await expect(item, `"${email}" is not in the invite list`).toHaveCount(0);
  }

  async isPendingInvitationListed(email: string, listed = true) {
    const row = this.getPendingTableRow(email);
    listed
      ? await expect(
          row,
          `Pending invitation for "${email}" is listed`,
        ).toBeVisible()
      : await expect(
          row,
          `Pending invitation for "${email}" is not listed`,
        ).toHaveCount(0);
  }

  /** Checks the Date added column has some real content — not an exact
   * value, since it's always a relative "Just now"-style timestamp. */
  async hasPendingInvitationDateAdded(email: string) {
    await expect(
      this.getPendingTableCell(email, PendingTableColumn.DateAdded),
      `Pending invitation for "${email}" shows a date added`,
    ).not.toBeEmpty();
  }

  async isTeamOptionsMenuShown() {
    await expect(
      this.moveTeamMenuItem,
      '"Move to another org" option is shown',
    ).toBeVisible();
    await expect(
      this.removeTeamFromOrgMenuItem,
      '"Remove from org" option is shown',
    ).toBeVisible();
  }

  async isMoveTeamDialogShown(teamName: string) {
    await expect(
      this.moveTeamDialog.getByRole('heading'),
      'Move team dialog title names the team',
    ).toHaveText(`Move ${teamName} to another of your organizations?`);
    await expect(
      this.moveTeamDialog.getByText(
        'Projects and files will remain available to team members. The team will get the configuration from the new organization.',
        { exact: true },
      ),
      'Move team dialog explains what happens to the team',
    ).toBeVisible();
    await expect(this.moveTeamCancelButton, 'Cancel button is shown').toBeVisible();
    await expect(
      this.moveTeamSubmitButton,
      '"Move team" button is shown',
    ).toBeVisible();
  }

  /** Checks the dialog offers exactly these destinations, in any order. */
  async hasMoveTeamDestinations(orgNames: string[]) {
    await expect(
      this.moveTeamDestinations,
      `Move team dialog lists ${orgNames.length} destination(s)`,
    ).toHaveCount(orgNames.length);
    for (const orgName of orgNames) {
      await expect(
        this.getMoveTeamDestinationLabel(orgName),
        `"${orgName}" is listed as a destination`,
      ).toBeVisible();
    }
  }

  async isMoveTeamDestinationSelected(orgName: string, selected = true) {
    const radio = this.getMoveTeamDestinationLabel(orgName).getByRole('radio');
    selected
      ? await expect(radio, `"${orgName}" is selected`).toBeChecked()
      : await expect(radio, `"${orgName}" is not selected`).not.toBeChecked();
  }

  async isNoMoveTeamDestinationSelected() {
    await expect(
      this.moveTeamDialog.getByRole('radio', { checked: true }),
      'No destination is selected',
    ).toHaveCount(0);
  }

  async isMoveTeamButtonEnabled(enabled = true) {
    enabled
      ? await expect(
          this.moveTeamSubmitButton,
          '"Move team" is enabled',
        ).toBeEnabled()
      : await expect(
          this.moveTeamSubmitButton,
          '"Move team" is disabled',
        ).toBeDisabled();
  }

  /** The alert shown when the selected destination only allows its own
   * members in teams and the team has pending invitations to outsiders. */
  async isMoveTeamRevokeInvitationsAlertShown(
    teamName: string,
    orgName: string,
    visible = true,
  ) {
    const alert = this.moveTeamDialog.getByText(
      `${teamName} has pending invitations to people outside ${orgName}. Moving it will revoke those invitations.`,
      { exact: true },
    );
    visible
      ? await expect(alert, 'Revoke-invitations alert is shown').toBeVisible()
      : await expect(alert, 'Revoke-invitations alert is not shown').toBeHidden();
  }

  /** `notMember`: the user isn't in the team, so the dialog also warns that
   * they'll lose access to it. */
  async isRemoveTeamDialogShown(
    teamName: string,
    orgName: string,
    { notMember = false } = {},
  ) {
    await expect(
      this.removeTeamDialog.getByRole('heading'),
      'Remove team dialog title names the team and the org',
    ).toHaveText(`Remove ${teamName} from ${orgName}?`);
    await expect(
      this.removeTeamDialog.getByText(
        `Team ${teamName} won't be deleted, and its members will find it under "Other teams". Its projects and files will keep working.`,
        { exact: true },
      ),
      'Remove team dialog explains the team keeps working',
    ).toBeVisible();
    const accessWarning = this.removeTeamDialog.getByText(
      `You are not a member of team ${teamName}, so you will lose access to its projects and files.`,
      { exact: true },
    );
    notMember
      ? await expect(accessWarning, 'Access-loss warning is shown').toBeVisible()
      : await expect(accessWarning, 'Access-loss warning is not shown').toBeHidden();
  }
}
