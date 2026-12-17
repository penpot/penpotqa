/**
 * The public flaky-history.json written by scripts/github-dashboard/flaky-tally.ts,
 * keyed by Qase ID. A test is a known flaky when it has failed and passed on
 * PRE at least KNOWN_FLAKY_MIN_OCCURRENCES times.
 */

export const KNOWN_FLAKY_MIN_OCCURRENCES = 2;

/**
 * Qase IDs of the known flaky tests, or undefined if the history can't be read.
 * @param reportsUrl - Public URL of the reports bucket, with no trailing slash.
 */
export async function fetchKnownFlaky(
  reportsUrl: string,
): Promise<Set<string> | undefined> {
  try {
    const res = await fetch(`${reportsUrl}/flaky-history.json`);
    if (!res.ok) return undefined;
    const payload = (await res.json()) as {
      tests?: Record<string, { occurrences?: unknown[] }>;
    };
    return new Set(
      Object.entries(payload.tests ?? {})
        .filter(
          ([, history]) =>
            (history.occurrences?.length ?? 0) >= KNOWN_FLAKY_MIN_OCCURRENCES,
        )
        .map(([qaseId]) => qaseId),
    );
  } catch {
    return undefined;
  }
}
