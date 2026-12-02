import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';
import { waitForPenpotApiResponse } from 'helpers/api/penpot-api';

/** Status of the WebGL rendering switch, which is also its accessible name. */
export type WebglRenderingStatus = 'Enabled' | 'Disabled';

/** Options of the "UI theme" picker. */
export const UiTheme = {
  Dark: 'Penpot Dark (default)',
  Light: 'Penpot Light',
  System: 'System theme',
} as const;

export type UiThemeName = (typeof UiTheme)[keyof typeof UiTheme];

/** Theme Penpot applies to the UI, after resolving "System theme". */
export type AppliedTheme = 'dark' | 'light';

/**
 * UI languages: their option in the "Language" picker and the "Update settings"
 * button label in that language.
 */
export const UiLanguage = {
  English: {
    option: 'English',
    updateSettings: 'Update settings',
  },
  Spanish: {
    option: 'Español',
    updateSettings: 'Actualizar opciones',
  },
  German: {
    option: 'Deutsch (community)',
    updateSettings: 'Einstellungen aktualisieren',
  },
  French: {
    option: 'Français (community)',
    updateSettings: 'Mettre à jour les paramètres',
  },
} as const;

export type UiLanguageName = keyof typeof UiLanguage;

/**
 * Your account > Settings (`?screen=settings-options`): language, UI theme and
 * the "WebGL rendering" section.
 */
export class SettingsSectionComponent extends BaseComponent {
  readonly uiThemePicker: Locator;
  /**
   * "Update settings" button, found in any language; outside `root`, whose name
   * changes with the language.
   */
  readonly updateSettingsButton: Locator;
  /** Language picker; outside `root` too. */
  readonly languagePicker: Locator;
  /** "Status" switch of the "WebGL rendering" section; saves as soon as it's clicked. */
  readonly webglRenderingSwitch: Locator;
  /** Toast shown after saving; it renders in a portal. */
  readonly toast: Locator;

  constructor(page: Page, root: Locator) {
    super(page, root);
    // The pickers have no accessible name: take the one after its heading
    this.uiThemePicker = root
      .getByRole('heading', { name: 'UI theme' })
      .locator('xpath=following-sibling::div[1]')
      .getByRole('combobox');
    // Its heading gets translated: take the combobox showing a language, e.g. "Español"
    this.languagePicker = [
      'Auto (browser)',
      ...Object.values(UiLanguage).map((l) => l.option),
    ]
      .map((option) => page.getByRole('combobox').filter({ hasText: option }))
      .reduce((picker, next) => picker.or(next));
    this.updateSettingsButton = page.getByTestId('submit-lang-change');
    this.webglRenderingSwitch = root.getByRole('switch');
    this.toast = page.locator('div[class*="shared_notification_pill__type-toast"]');
  }

  /**
   * Checks the toast shown after saving.
   * @param message Expected toast text.
   */
  private async checkToast(message: string) {
    await expect(this.toast, `Toast is "${message}"`).toHaveText(message);
  }

  /**
   * Picks a UI theme and saves it with "Update settings".
   * @param theme Theme to pick, e.g. UiTheme.Light.
   */
  async selectUiTheme(theme: UiThemeName) {
    await this.uiThemePicker.click();
    await this.root.getByRole('option', { name: theme, exact: true }).click();
    await this.updateSettingsButton.click();
    await this.checkToast('Profile saved successfully!');
  }

  /**
   * Emulates the operating system's color scheme, which "System theme" follows.
   * @param scheme 'dark' or 'light'.
   */
  async emulateSystemColorScheme(scheme: AppliedTheme) {
    await this.page.emulateMedia({ colorScheme: scheme });
  }

  /**
   * Checks the theme applied to the UI, by the class Penpot sets on <body>
   * ("default" for dark, "light" for light).
   * @param theme Expected theme, 'dark' or 'light'.
   */
  async checkAppliedTheme(theme: AppliedTheme) {
    // <body> has no role or test id; Penpot puts the theme class on it
    await expect(
      this.page.locator('body'),
      `UI uses the ${theme} theme`,
    ).toHaveClass(theme === 'dark' ? 'default' : 'light');
  }

  /**
   * Picks a UI language, saves it with "Update settings" and checks it's saved,
   * the save toast is shown and the UI is shown in the new language.
   * @param language Language to pick, e.g. 'Spanish'.
   */
  async selectLanguage(language: UiLanguageName) {
    await this.languagePicker.waitFor({ state: 'visible' });
    // Wait for the save request itself, registered before saving
    const profileSaved = waitForPenpotApiResponse(this.page, 'update-profile');
    // Right after a previous save, the profile refresh can reset the form and drop the
    // new choice (the button goes back to disabled): pick it again until it sticks
    await expect(async () => {
      await this.languagePicker.click();
      await this.page
        .getByRole('option', { name: UiLanguage[language].option, exact: true })
        .click({ timeout: 2000 });
      await this.updateSettingsButton.click({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
    const response = await profileSaved;
    expect(response.ok(), `${language} is saved`).toBe(true);
    // In fast automated runs, the save can return before the new language's
    // translations load, and the toast comes in the previous language: check the
    // toast is shown, not its language
    await expect(this.toast, 'Save toast is shown').toBeVisible();
    // Then the UI can also stay in the previous language until the page reloads
    // (seen in CI, not by hand): reload until it shows
    await expect(async () => {
      try {
        await expect(this.updateSettingsButton).toHaveText(
          UiLanguage[language].updateSettings,
          { timeout: 3000 },
        );
      } catch (error) {
        await this.page.reload();
        throw error;
      }
    }).toPass({ timeout: 20000 });
    await this.checkUiLanguage(language);
  }

  /**
   * Checks the UI is shown in a language, by the "Update settings" button label.
   * @param language Expected language, e.g. 'French'.
   */
  async checkUiLanguage(language: UiLanguageName) {
    await expect(this.updateSettingsButton, `UI is shown in ${language}`).toHaveText(
      UiLanguage[language].updateSettings,
    );
  }

  /**
   * Clicks the WebGL rendering switch and checks the toast that confirms the
   * change.
   * @param enabled `true` to enable WebGL rendering, `false` to disable it.
   */
  async toggleWebglRendering(enabled: boolean) {
    await this.checkWebglRenderingStatus(enabled ? 'Disabled' : 'Enabled');
    await this.webglRenderingSwitch.click();
    await this.checkToast(`WebGL rendering ${enabled ? 'enabled' : 'disabled'}`);
    await this.checkWebglRenderingStatus(enabled ? 'Enabled' : 'Disabled');
  }

  /**
   * Checks the status shown by the WebGL rendering switch.
   * @param status 'Enabled' (switch on) or 'Disabled' (switch off).
   */
  async checkWebglRenderingStatus(status: WebglRenderingStatus) {
    await expect(
      this.webglRenderingSwitch,
      `WebGL rendering is ${status.toLowerCase()} in Settings`,
    ).toHaveAccessibleName(status);
    await expect(
      this.webglRenderingSwitch,
      `WebGL rendering switch is ${status === 'Enabled' ? 'on' : 'off'}`,
    ).toHaveAttribute('aria-checked', String(status === 'Enabled'));
  }
}
