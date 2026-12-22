// Cloudflare Worker that starts the daily PRE run at 20:00 Europe/Madrid.
// GitHub's own `schedule` event started it hours late.

const WORKFLOW_URL =
  'https://api.github.com/repos/penpot/penpotqa/actions/workflows/playwright_pre_daily.yml';
const MADRID_HOUR = '20';

interface Env {
  WORKFLOW_TOKEN: string;
  MATTERMOST_WEBHOOK_URL: string;
}

function madridHour(time: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(time);
}

async function startDailyRun(token: string): Promise<void> {
  const response = await fetch(`${WORKFLOW_URL}/dispatches`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'User-Agent': 'penpotqa-daily-cron',
    },
    body: JSON.stringify({ ref: 'main' }),
  });
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status}: ${await response.text()}`);
  }
}

export default {
  async scheduled(controller: { scheduledTime: number }, env: Env): Promise<void> {
    // Crons are in UTC, so it wakes up at 18:00 and 19:00 and only one is 20:00 in Madrid.
    if (madridHour(controller.scheduledTime) !== MADRID_HOUR) return;

    try {
      await startDailyRun(env.WORKFLOW_TOKEN);
    } catch (error) {
      await fetch(env.MATTERMOST_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `**:warning: The daily PRE run could not be started** — ${error}`,
        }),
      });
      throw error;
    }
  },
};
