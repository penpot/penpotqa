import type { APIRequestContext } from '@playwright/test';
import { callPenpotApi } from 'helpers/api/penpot-api';

export type EnableMcpServerOptions = {
  /**
   * How long the MCP key lasts, as the "Expiration date" select sends it (e.g.
   * `720h` = 30 days). Omitted = the key never expires.
   */
  expiration?: string;
};

/**
 * Enables the MCP server for the logged-in profile, as Your account > Integrations
 * does: generates the "MCP key" and turns the MCP server switch on. Call it before
 * the app loads (or reload afterwards) so the UI starts with MCP enabled.
 */
export async function enableMcpServer(
  request: APIRequestContext,
  { expiration }: EnableMcpServerOptions = {},
) {
  await callPenpotApi(request, 'create-access-token', {
    name: 'MCP key',
    perms: null,
    type: 'mcp',
    ...(expiration && { expiration }),
  });
  await callPenpotApi(request, 'update-profile-props', {
    props: { mcpEnabled: true },
  });
}
