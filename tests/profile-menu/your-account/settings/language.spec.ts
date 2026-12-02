import { type UiLanguageName } from '@pages/your-account/settings-section-component';
import { settingsTest } from '@tests/profile-menu/your-account/your-account-fixture';
import { qase } from 'playwright-qase-reporter/playwright';

settingsTest(
  qase([203], 'Change multiple language'),
  async ({ yourAccountPage }) => {
    const { settings } = yourAccountPage;
    const languages: UiLanguageName[] = ['English', 'Spanish', 'German', 'French'];

    for (const language of languages) {
      await settingsTest.step(
        `Select UI language - ${language} and click "Update settings" button`,
        async () => {
          await settings.selectLanguage(language);
        },
      );
    }

    await settingsTest.step('Verify the UI is shown in French', async () => {
      await settings.checkUiLanguage('French');
    });
  },
);
