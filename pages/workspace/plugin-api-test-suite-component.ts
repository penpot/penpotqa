import { BaseComponent } from '@pages/base-component';
import { type Locator, type Page, expect } from '@playwright/test';

/** Title of the plugin, shown in its window header and on its `plugin-modal` host. */
const PLUGIN_TITLE = 'Plugin API Test Suite';

/** Status a group or a test shows (its bullet's title), as a regex alternation. */
const STATUS = '(Not run|Running…|Passed|Failed)';

/** Manifest of the Plugin API Test Suite plugin served by the environment under test. */
export const PLUGIN_API_TEST_SUITE_MANIFEST_URL = new URL(
  'plugins/plugin-api-test-suite/manifest.json',
  process.env.BASE_URL,
).href;

/**
 * Escapes a text so it can be matched literally inside a regular expression.
 * @param text - Text to escape (e.g. a group name such as 'Fills & strokes / Fills').
 * @returns The escaped text.
 */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Window of the Plugin API Test Suite plugin: a launcher that runs a battery
 * of Plugin API tests in the open file and shows their results and the API
 * coverage. Its UI lives in an iframe inside the `plugin-modal` element.
 */
export class PluginApiTestSuiteComponent extends BaseComponent {
  readonly apiCoverageTitle: Locator;
  readonly coverageByInterfaceToggle: Locator;
  readonly coverageInterfaces: Locator;
  readonly coverageProgressBar: Locator;
  readonly runAllButton: Locator;
  readonly stopButton: Locator;
  readonly summary: Locator;
  readonly testRows: Locator;
  readonly title: Locator;

  constructor(page: Page) {
    super(
      page,
      page
        .getByTitle(PLUGIN_TITLE)
        .locator('iframe')
        .contentFrame()
        .getByRole('main'),
    );
    this.apiCoverageTitle = this.root.getByText('API coverage', { exact: true });
    this.coverageByInterfaceToggle = this.root.getByText('Coverage by interface', {
      exact: true,
    });
    this.coverageInterfaces = this.root.getByRole('group').getByRole('strong');
    this.coverageProgressBar = this.root.getByRole('progressbar', {
      name: /^[\d.]+% recorded, [\d.]+% effective$/,
    });
    this.runAllButton = this.root.getByRole('button', { name: 'Run all' });
    this.stopButton = this.root.getByRole('button', { name: 'Stop' });
    this.summary = this.root.getByText(/^\d+ tests · \d+ passed · \d+ failed/);
    this.testRows = this.root.getByRole('listitem');
    this.title = this.root.getByRole('heading', { name: PLUGIN_TITLE });
  }

  /**
   * Returns the toggle button of a test group, whose accessible name is
   * '<status> <group> <passed> / <failed> · <total> tests'.
   * @param group - Group name as shown in the list (e.g. 'Colors').
   * @returns The group's toggle button.
   */
  getGroupToggle(group: string): Locator {
    return this.root.getByRole('button', {
      name: new RegExp(
        `^${STATUS} ${escapeRegExp(group)} \\d+ / \\d+ · \\d+ tests?$`,
      ),
    });
  }

  /** Clicks 'Run all' to launch every test of the suite. */
  async clickRunAllButton() {
    await this.runAllButton.click();
  }

  /**
   * Clicks a test group to expand or collapse its tests.
   * @param group - Group name as shown in the list (e.g. 'Colors').
   */
  async clickGroup(group: string) {
    await this.getGroupToggle(group).click();
  }

  /** Expands 'Coverage by interface' below the API coverage bar. */
  async expandCoverageByInterface() {
    await this.coverageByInterfaceToggle.click();
  }

  /** Checks the plugin window is open, showing its title and 'Run all'. */
  async checkPluginIsVisible() {
    await expect(this.title, `"${PLUGIN_TITLE}" title is visible`).toBeVisible();
    await expect(this.runAllButton, '"Run all" button is visible').toBeVisible();
  }

  /**
   * Checks the suite is running: 'Stop' replaces 'Run all' and the summary
   * ends with 'Running…'.
   */
  async checkRunIsInProgress() {
    await expect(this.stopButton, '"Stop" button is visible').toBeVisible();
    await expect(this.runAllButton, '"Run all" button is hidden').toBeHidden();
    await expect(this.summary, 'Summary shows the run is in progress').toHaveText(
      /^\d+ tests · \d+ passed · \d+ failed · Running…$/,
    );
  }

  /**
   * Checks every test of a group passed: the group shows the Passed status and
   * as many passed tests as its total, with none failed.
   * @param group - Group name as shown in the list (e.g. 'Colors').
   */
  async checkGroupHasPassed(group: string) {
    await expect(
      this.getGroupToggle(group),
      `Every test in "${group}" passed`,
    ).toHaveAccessibleName(
      new RegExp(`^Passed ${escapeRegExp(group)} (\\d+) / 0 · \\1 tests?$`),
    );
  }

  /**
   * Checks an expanded group lists one row per test, each with an unticked
   * checkbox, its status and name, the time it took and a button to run it
   * alone. Only that group must be expanded.
   * @param group - Group name as shown in the list (e.g. 'Colors').
   */
  async checkGroupTestRows(group: string) {
    const toggle = this.getGroupToggle(group);
    await expect(toggle, `"${group}" is expanded`).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    const total = Number((await toggle.innerText()).match(/(\d+) tests?$/)?.[1]);
    await expect(this.testRows, `"${group}" lists its ${total} tests`).toHaveCount(
      total,
    );
    await expect(
      this.testRows.getByRole('checkbox', { checked: false }),
      'Every test has an unticked checkbox',
    ).toHaveCount(total);
    await expect(
      this.testRows.getByRole('checkbox', { name: new RegExp(`^${STATUS} `) }),
      'Every test shows its status',
    ).toHaveCount(total);
    await expect(
      this.testRows.getByText(/^\d+ms$/),
      'Every test shows the time it took',
    ).toHaveCount(total);
    await expect(
      this.testRows.getByRole('button', { name: /^Run "/ }),
      'Every test has a button to run it alone',
    ).toHaveCount(total);
  }

  /**
   * Waits for the whole suite to finish: 'Run all' replaces 'Stop' and the
   * summary no longer says 'Running…'.
   * @param timeout - Maximum wait in ms (default 10 minutes; a full run takes about 7).
   */
  async waitForRunToFinish(timeout = 10 * 60 * 1000) {
    await expect(this.runAllButton, '"Run all" button is back').toBeVisible({
      timeout,
    });
    await expect(this.stopButton, '"Stop" button is hidden').toBeHidden();
    await expect(this.summary, 'Summary no longer shows the run').not.toHaveText(
      /Running…/,
    );
  }

  /** Checks the summary shows every test passed: as many passed as tests, none failed. */
  async checkAllTestsPassed() {
    await expect(this.summary, 'Every API test passed').toHaveText(
      /^(\d+) tests · \1 passed · 0 failed$/,
    );
  }

  /** Checks the API coverage bar shows the recorded and effective percentages. */
  async checkApiCoverageIsVisible() {
    await expect(this.apiCoverageTitle, '"API coverage" is visible').toBeVisible();
    await expect(
      this.coverageProgressBar,
      'Coverage bar shows the recorded and effective percentages',
    ).toBeVisible();
  }

  /** Checks 'Coverage by interface' lists the API interfaces and their methods. */
  async checkCoverageInterfacesAreVisible() {
    await expect(
      this.coverageInterfaces,
      'Coverage by interface lists the API interfaces',
    ).not.toHaveCount(0);
  }
}
