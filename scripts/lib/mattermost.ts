/**
 * Posts a message through the MATTERMOST_WEBHOOK_URL incoming webhook, in
 * MATTERMOST_CHANNEL if it's set.
 * @param text - Message in Mattermost Markdown.
 * @param username - Sender name shown in the channel.
 */
export async function postToMattermost(
  text: string,
  username: string,
): Promise<void> {
  const url = process.env.MATTERMOST_WEBHOOK_URL;
  if (!url)
    throw new Error(
      'MATTERMOST_WEBHOOK_URL is not set (use --dry-run to only print)',
    );
  const channel = process.env.MATTERMOST_CHANNEL?.trim();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, text, ...(channel && { channel }) }),
  });
  if (!res.ok) throw new Error(`Mattermost: HTTP ${res.status} ${await res.text()}`);
}
