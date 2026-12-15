const { readResultsFromFile } = require('./saveTestResults');

async function generateMessage(
  folderPath = null,
  repeatEach = null,
  isManualExecution = false,
  username = null,
  browserName = 'Chrome',
  reportSuffix = '',
  testdinoUrl = null,
) {
  function roundNumber(num) {
    return Math.round(num * 100) / 100;
  }
  function formatDuration(ms) {
    const totalSeconds = Math.round(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours}h ${minutes}m ${seconds}s`;
  }
  const results = await readResultsFromFile();

  if (!results) {
    return 'Error: Could not read test results';
  }

  const workflowName = isManualExecution ? 'PR_manual' : 'PRE_chrome_daily';
  const reportDir = reportSuffix
    ? `run-${process.env.GITHUB_RUN_ID}-${reportSuffix}`
    : `run-${process.env.GITHUB_RUN_ID}`;
  const runUrl = `https://github.com/penpot/penpotqa/actions/runs/${process.env.GITHUB_RUN_ID}`;
  const reportUrl = `https://${process.env.AWS_S3_BUCKET}.s3.amazonaws.com/${reportDir}/index.html`;

  // Short run number (#856) first, so the post can be matched with the report index and the triage.
  const title = [
    `**[Run #${process.env.GITHUB_RUN_NUMBER}](${runUrl})**`,
    workflowName,
    reportSuffix,
  ].filter(Boolean);

  const summary = [
    `:white_check_mark: ${results.Passed} passed`,
    `:x: ${results.Failed} failed`,
    `:ballot_box_with_check: ${results.Flaky} flaky`,
    `**${roundNumber(results.PercentPassed)}%**`,
    `:stopwatch: ${formatDuration(results.Duration)}`,
  ];

  const tests = [
    folderPath && `:file_folder: Tests: \`${folderPath}\``,
    repeatEach && `:repeat: x${repeatEach}`,
  ].filter(Boolean);

  const links = [
    `:page_facing_up: [Report](${reportUrl})`,
    testdinoUrl && `:t-rex: [TestDino](${testdinoUrl})`,
  ].filter(Boolean);

  // The branch goes in backticks: a branch that starts with a username
  // (estefafdez/...) would otherwise be a Mattermost mention.
  const lines = [
    title.join(' · '),
    summary.join(' · '),
    `:computer: Browser: ${browserName}`,
    `:herb: Branch: \`${process.env.GITHUB_REF_NAME || 'N/A'}\``,
    tests.join(' · '),
    links.join(' · '),
    username && `:wave: @${username} your run has finished!`,
  ].filter(Boolean);

  const message = lines.join('\n');
  console.log(message);
  return message;
}

module.exports = { generateMessage };
