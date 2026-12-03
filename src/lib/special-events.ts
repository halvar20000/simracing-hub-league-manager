/**
 * Results-only leagues ("CAS Special Events", e.g. the Advents Cup, Thomas
 * 2026-12-03): no points, no standings, no registration. An admin uploads the
 * iRacing result and every driver in it is registered automatically
 * (iracing-json-import.ts), so the race counts for the CAS Rating.
 * Pure + not "use server".
 */
export const RESULTS_ONLY_LEAGUE_SLUGS = new Set<string>(["cas-special-events"]);

export function isResultsOnlyLeague(slug: string): boolean {
  return RESULTS_ONLY_LEAGUE_SLUGS.has(slug);
}
