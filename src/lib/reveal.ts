// Your level never moves on screen before a match is confirmed (Marco, 23 Dec). Once it is, the new level is
// revealed: the next time you open Home, the result opens by itself, once. Pure functions only.
export type Revealable = { id: string; status: string; kind: string; confirmedAt?: string | null };

/**
 * The newest confirmed match you haven't seen the result of, or null. `seen` is the confirmation time of the last
 * result seen on this device; null means a device with no record yet, where old results aren't replayed.
 * Friendlies don't change levels, so there's nothing to reveal.
 */
export function resultToReveal<T extends Revealable>(matches: T[], seen: string | null): T | null {
  if (seen === null) return null;
  const fresh = matches.filter((m) => m.status === 'confirmed' && m.kind !== 'friendly' && m.confirmedAt && isNewer(m.confirmedAt, seen));
  return fresh.sort((x, y) => Date.parse(y.confirmedAt!) - Date.parse(x.confirmedAt!))[0] ?? null;
}

/** `seen` is '' when nothing has been confirmed yet, so the first result counts as new. */
export const isNewer = (confirmedAt: string, seen: string | null) => !seen || Date.parse(confirmedAt) > Date.parse(seen);

/** Where a device with no record starts: the newest result so far, or '' when there's none. */
export function firstSeen(matches: Revealable[]): string {
  return matches.reduce((last, m) => (m.confirmedAt && isNewer(m.confirmedAt, last) ? m.confirmedAt : last), '');
}
