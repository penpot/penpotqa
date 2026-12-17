# penpotqa

QA Test for Penpot

Based on Playwright framework.

**1. Initial requirements and configuration.**

Prerequisites for local run:

- Ubuntu 24.04 OS
- Screen resolution 1920x1080
- Installed Node.js, the version in `.nvmrc` (`nvm use`)
- The _.env_ file added to the root of the project with the following env variables:
  - `LOGIN_PWD` (password set on the accounts that tests register)
  - `SSO_LOGIN_EMAIL` (SSO test email)
  - `SSO_LOGIN_PWD` (SSO test password)
  - `BASE_URL` (Penpot url - e.g. http://localhost:9001/ if deployed locally)
  - `GMAIL_NAME` (Gmail account name for Gmail API integration)
  - `GMAIL_DOMAIN` (Domain for the account to access Gmail API Integration)
  - `REFRESH_TOKEN` (Token for email access)
  - `CLIENT_ID` (for email access)
  - `CLIENT_SECRET` (for email access)
  - `STRIPE_SK` (for Stripe API access)
  - `ENTERPRISE_SSO_ISSUER_URL` (OpenID Connect test tenant issuer URL, for the Organization SSO enterprise tests)
  - `ENTERPRISE_SSO_CLIENT_ID` (client ID for the same test tenant)
  - `ENTERPRISE_SSO_CLIENT_SECRET` (client secret for the same test tenant)

**2. Gmail Integration.**

Gmail API integrations requires previous configuration by setting up Gmail API from Google Cloud Platform and getting a refresh token from https://developers.google.com/oauthplayground/.

**3. Test run - main notes.**

Once the repo is cloned you can follow these steps to use the correct node version, install the project dependencies, and Playwright with the latests browsers.

```
nvm use
npm install
npx playwright install
```

You can check the versions of Playwright and Node using these commands:

```
node --version
npx playwright --version
```

By default, `npm test` runs all tests in Chrome browser (the script `"test": "npx playwright test --project=chrome"` in _package.js_).
To run the specific test/tests, change the test script in _package.js_ in the next ways (or add a separate script):

- Run single test (by title) - e.g. `"npx playwright test -g \"CO-154 Transform ellipse to path\" --project=chrome"`
- Run single test spec (file) - e.g. `"npx playwright test tests/login.spec.js --project=chrome"`
- Run specific tests package (folder) - e.g. `"npx playwright test tests/dashboard --project=chrome"`

**4. Test run via Docker.**

As an alternative to installing Node.js and Playwright locally, tests can be run inside a Docker container using the provided `docker-compose.yml`. This is useful to get a consistent environment without worrying about local Node/browser versions.

Prerequisites:

- Docker installed. You can install Docker from [https://docs.docker.com/engine/install/](https://docs.docker.com/engine/install/). Select your operating system from the list and follow the installation steps.
- The `.env` file configured in the root of the project (see section 1)

Available scripts:

- `npm run test:docker` - runs `docker compose run --rm playwright`. It installs the project dependencies, installs Chrome with its OS dependencies inside the container, and runs `npx playwright test --project=chrome` (equivalent to `npm test`, but inside Docker).
- `npm run test:docker:ui` - runs `docker compose run --rm --service-ports playwright-ui`. Same as above, but launches Playwright in UI mode and exposes it on port `8080`, so it can be opened at `http://localhost:8080`.

The `docker-compose.yml` file accepts the following variables, which can be set in the `.env` file:

- `DOCKER_PLATFORM` - platform used to run the container (default: `linux/amd64`). This default works as-is on Windows and Linux x86_64 (native, no emulation). On an ARM64 host (e.g. Apple Silicon, Windows/Linux ARM), it can be set to `linux/arm64` to run natively instead of emulating amd64, as long as the image tag below has an arm64 build.
- `PLAYWRIGHT_DOCKER_TAG` - tag of the `mcr.microsoft.com/playwright` image to use (default: `v1.66.0-noble`). It should match the resolved `@playwright/test` version (see `package-lock.json`).

To use them, add (and uncomment) the following lines to your `.env` file:

```
# DOCKER_PLATFORM=linux/arm64
# PLAYWRIGHT_DOCKER_TAG=v1.66.0-noble
```

Notes:

- The project directory is mounted as `/work` inside the container. The `node_modules` folder and the Playwright browsers are kept in separate Docker volumes (`pw-node-modules` and `pw-browsers`) so they don't mix with the host installation.
- All other variables from `.env` (e.g. `LOGIN_PWD`, `BASE_URL`, etc.) are used the same way as for a local run.
- **Whenever `@playwright/test` is updated, the `PLAYWRIGHT_DOCKER_TAG` default in `docker-compose.yml` must also be updated** to match the new version (e.g. if upgrading to `1.52.0`, set the tag to `v1.52.0-noble`). The resolved version can be checked in `package-lock.json`.

**5. Test run - additional settings.**

Some settings from _playwright.config.js_ may be useful:

- By default, test retries are enabled (test retries 2 times in case of failure). To disable them, change the value of `retries` property to 0
- `timeout` and `expect.timeout` - maximum time of execution a single test and of a waiting expect() condition to be met accordingly
- `use.headless `- change to _false_ to run in headed browser mode
- `use.channel: "chrome"` - comment out to run tests in Chromium instead of Chrome (for "chrome" project)

**6. Parallel tests execution.**

- All tests should be independent for running them in parallel mode
- For run tests in parallel mode need to update key `workers` in `playwright.config.js` file
- `workers`: `process.env.CI ? 6 : 3` - by default 3 workers are used for local run and 6 to run on CI/CD.
- For disabling parallelism set `workers` to 1.

**7. Tests amount and execution time.**

- For now there are 531 tests in current repository
- If parallel execution is enabled with default amount of workers (3) the average time for each browser is the following:
- Chrome: 72 mins

**8. Snapshots comparison.**

Expected snapshots are stored in _tests/{spec-name}-snapshots/{project-name}_ folders (where project-name is the browser name).
In most of the cases, they capture and compare not the whole visible area of the screen but only the single element/section (e.g. created shape or canvas with created board).
It helps to avoid the failure of the tests upon such changes in the UI like adding new sections to the Design panel, new buttons to the toolbars and so on.
Such tests use the pattern:
`await expect(<pageName.elementName>).toHaveScreenshot("snapshotName.png");`
However, about 10% of the tests capture and compare all visible area of the screen, since in such scenarios it makes sense to check not only the layers/canvas, but the panels, toolbar, etc.
These tests are use the pattern:
`await expect(page).toHaveScreenshot("snapshotName.png", { mask: [pageName.elementName], });`
Masking is used in order to ignore the elements which have unpredictable text content or values (e.g. username, timestamp, etc.).
Therefore, however the impact of future UI changes to snapshots comparison is minimized, it is impossible to avoid such cases at all.
However, it is rather simple to update snapshots:

- Upon test failure, compare the actual and expected snapshots and verify that the difference occurred due to intended changes in UI.
- Delete expected snapshot from folder.
- Run the test one more time, which will capture the actual snapshot and write it as expected to the appropriate folder.
- Run tests in headless mode to get new snapshots.
- Commit the new expected snapshot and push.

Note 1: there is a known issue that Chrome does render differently in headless and headed modes, that's why
`expect.toHaveScreenshot.maxDiffPixelRatio: 0.01` is set in _playwright.config.js_ for "chrome" project , which means that
an acceptable ratio of pixels that are different to the total amount of pixels is 1% within screenshot comparison.

**9. Check Qase non-regression tests.**

A script is available to check which test cases in Qase are non-regression:

1. Get your Qase API token from [Qase API Tokens](https://app.qase.io/user/api/token) and add it to `.env`:

   ```
   QASE_TOKEN=your_token_here
   ```

2. Edit `helpers/check-qase-non-regression.ts` and add your test case IDs to the `IDS` array.

3. Run:
   ```
   npx tsx helpers/check-qase-non-regression.ts
   ```

**10. Demo account fixture logic.**

Most tests log in with a disposable demo Penpot account, created directly via API (`demoAccountApiFixture` in `fixtures.ts`, backed by `helpers/accounts/create-demo-user.ts`). It's faster than `registerTest` since it skips both the UI registration form and the onboarding flow.

- `createDemoUser()` calls the `create-demo-profile` RPC (`POST /api/rpc/command/create-demo-profile?_fmt=json`) with `{ "skip-onboarding": true }`. This flag marks `onboarding-viewed` and `release-notes-viewed` as already completed server-side, so the account lands straight on the dashboard instead of stepping through the onboarding questions, team-choice and release-notes modals.
- The RPC returns a backend-generated `email`/`password` pair. The helper then logs in via the `login-with-password` RPC using `page.context().request`, so Playwright stores the resulting session cookie directly in the browser context (no manual cookie handling needed).
- Demo profile emails are always backend-generated, non-deliverable placeholders (`demo-<uuid>@demo.example.com`) — there's no parameter to set a real, readable email address. **Only use the demo account for tests that don't need to read email sent to it** (e.g. accepting a team invite, reading an SSO-activation notice). For those cases, use `registerTest` or the existing Gmail-alias pattern instead (a `GMAIL_NAME+role+unique@GMAIL_DOMAIN` address via `helpers/teams/invite-email.ts`, read with `helpers/gmail.js`).
- Demo profiles are gated server-side by Penpot's `:demo-users` config flag and are flagged `is-demo: true` in the database.
- Cleanup is automatic: demo profiles, and anything solely owned by them (teams, files, etc.), are purged after the server's configured deletion delay (7 days in our test environments), so the suite has no global teardown. Penpot's `create-demo-profile` RPC also accepts an optional `expires-in` duration (between 5 minutes and the configured global deletion delay) to request a shorter TTL than the global delay, e.g.:

  ```
  { 'skip-onboarding': true, 'expires-in': '10m' }
  ```

**11. Running tests via GitHub Actions.**

On _Settings > Environments_ page 2 environments were created: _PRE_ and _PRO_.
For each environment the appropriate secrets were added:

- _LOGIN_PWD_ (password set on the accounts that tests register)
- _SSO_LOGIN_EMAIL_ (SSO test email)
- _SSO_LOGIN_PWD_ (SSO test password)
- _BASE_URL_ (Penpot url)
- _GMAIL_NAME_ (Gmail account name for email verification)
- _GMAIL_DOMAIN_ (Domain for the account to access Gmail API Integration)
- _REFRESH_TOKEN_ (Token for email access)
- _CLIENT_ID_ (for email access)
- _CLIENT_SECRET_ (for email access)
- _ENTERPRISE_SSO_ISSUER_URL_ (OpenID Connect test tenant issuer URL, for the Organization SSO enterprise tests)
- _ENTERPRISE_SSO_CLIENT_ID_ (client ID for the same test tenant)
- _ENTERPRISE_SSO_CLIENT_SECRET_ (client secret for the same test tenant)

2 _.yml_ files were added into _.github/workflows_ directory with settings for environments:

- tests for _PRE_ env will be run by schedule: each Thursday at 6:00 am UTC (and also it is possible to trigger them manually)
- tests for _PRO_ env will be run only by request and triggered manually

**Note**:

- The UTC time is used for schedule set up.
- There may be a delay for start running tests by schedule. It will take nearly 5-15 minutes.

There are 2 workflows on _Actions_ tab:

- Penpot Regression Tests on PRO env
- Penpot Regression Tests on PRE env

To run workflow by request you need to open it from the left sidebar and click on _[Run workflow]_ > _[Run workflow]_.
In a few seconds running should be start.

**Note**:
Before running tests on PRO env need to manually log in with test account on PRO server and close the 'Release Notes' popup.

**Tests run results:**

When the run will be finished the appropriate marker will appear near the current workflow:

- `green icon` - workflow has been passed
- `red icon` - workflow has been failed

It is possible to open workflows (both passed and failed) and look through the _Summary_ info:

- Status
- Total duration
- Artifacts

In _Artifacts_ section there will be a _'playwright-report.zip'_ file. It is possible to download it, extract and open _index.html_ file with the default playwright report.

**12. Running the suite against a dev branch or another environment.**

Penpot developers can test their branch on a temporary environment from infra without a copy of penpotqa: in _Actions_, run **Manual Penpot Tests on any environment** with the environment's URL as `base_url`, plus the folders, specs or Qase IDs to run. Tests tagged `@external` (Gmail, SSO) are always skipped and nothing is reported to Qase. The workflow uses the [`run-penpotqa`](.github/actions/run-penpotqa) action, which other workflows can call too.

See the [run-penpotqa README](.github/actions/run-penpotqa/README.md) for the steps, the requirements and how to read the results. Tag any new test that needs Gmail, SSO, Stripe or the licenses manager with `@external`.

**For Penpot devs: which tests should I run?**

If you don't know which tests cover your change, run **Test my Penpot PR** in _Actions_ with your PR's URL and your environment's URL: it suggests the tests and runs them against your environment in one go ([details](.github/workflows/README.md#test-my-penpot-pr)). To only see the suggestion, run **Suggest tests for a Penpot PR**: the run summary lists the tests and the inputs for **Manual Penpot Tests on any environment** ([details](.github/workflows/README.md#suggest-tests-for-a-penpot-pr)).

For more detail, ask Claude Code. Clone penpotqa, open Claude Code in it and run:

```
/suggest-tests https://github.com/penpot/penpot/pull/<number>
```

You can also pass a local branch or describe the change ("I changed the flex layout gap inputs"). For a PR URL, Claude reads the PR with the `gh` CLI; without it, paste the list of changed files. The [`suggest-tests`](.claude/skills/suggest-tests/SKILL.md) skill answers with:

- the tests to run, most relevant first, with their Qase priority
- the inputs for **Manual Penpot Tests on any environment** (`tests` and `grep`), and the same command for a local run
- the related Qase cases that aren't automated, to check by hand
- now and then, a short note for QA you can pass on, for example a critical workflow with no test

The skill only reads: it never runs tests or changes anything in penpotqa or Qase. Qase is optional. Without access, the suggestions come from the specs alone. With a Qase account, sign in from Claude Code with `/mcp` → qase to also get the manual cases. Ask the QA team for read-only access to the PENPOT project.
