// Who played with whom: partner swaps, recent players and spotting a match someone already entered.
// Pure functions only.
import { sameSets, SetScore } from './score.ts';

/**
 * "Swap partners": the next way to split the same four into two teams. You stay in slot 1.
 * [you, A, B, C] → [you, B, C, A] → [you, C, A, B] → back to [you, A, B, C].
 */
export function swapPartners<T>(four: [T, T, T, T]): [T, T, T, T] {
  return [four[0], four[2], four[3], four[1]];
}

export type Played = { playerId: string | null; name: string };

/**
 * The people you play with most, most matches first, then most recent. Matches are newest first; each lists
 * everyone in it. Guests count by name. You are left out.
 */
export function recentPlayers<T extends Played>(matches: T[][], me: string, n = 8): T[] {
  const seen = new Map<string, { p: T; count: number; first: number }>();
  matches.forEach((m, i) => {
    for (const p of m) {
      if (p.playerId === me) continue;
      const key = p.playerId ?? `guest:${p.name.trim().toLowerCase()}`;
      const row = seen.get(key);
      if (row) row.count++;
      else seen.set(key, { p, count: 1, first: i });
    }
  });
  return [...seen.values()].sort((x, y) => y.count - x.count || x.first - y.first).slice(0, n).map((r) => r.p);
}

/** Calendar day in Israel, e.g. '2026-12-19'. */
export const dayIL = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });

/**
 * Days a match can be entered for, newest first: today and the 6 before it. A match entered more than 7 days late
 * needs all four players to confirm (LATE_ENTRY_DAYS in ./settle), so the list stops before that.
 */
export const ENTRY_DAYS = 7;
export function entryDays(now: Date): { daysAgo: number; label: string }[] {
  return Array.from({ length: ENTRY_DAYS }, (_, daysAgo) => {
    if (daysAgo === 0) return { daysAgo, label: 'Today' };
    if (daysAgo === 1) return { daysAgo, label: 'Yesterday' };
    const [y, m, d] = dayIL(now.toISOString()).split('-').map(Number);
    const label = new Date(Date.UTC(y!, m! - 1, d! - daysAgo)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
    return { daysAgo, label };
  });
}
/** When a match on that day is recorded as played: the same time of day as now. */
export const playedOn = (daysAgo: number, now: Date) => new Date(now.getTime() - daysAgo * 86400000);

export type Lineup = { us: (string | null)[]; them: (string | null)[] };
const sameTeam = (x: (string | null)[], y: (string | null)[]) => {
  const ids = (t: (string | null)[]) => t.filter(Boolean).sort().join(',');
  return ids(x) === ids(y) && x.filter((p) => !p).length === y.filter((p) => !p).length;
};

export type Candidate = Lineup & { id: string; playedAt: string; status: string; sets: SetScore[] };
export type Duplicate = { id: string; sameScore: boolean; status: string };

/**
 * Before logging: has this match already been entered? Same day in Israel, same two teams (players on the app
 * by id, guests by count). Candidates and the new entry both read "us" from your side, and sets from your side.
 */
export function findDuplicate(entry: Lineup & { playedAt: string; sets: SetScore[] }, candidates: Candidate[]): Duplicate | null {
  const day = dayIL(entry.playedAt);
  const hit = candidates.find((c) => ['pending', 'disputed', 'confirmed'].includes(c.status) && dayIL(c.playedAt) === day
    && sameTeam(c.us, entry.us) && sameTeam(c.them, entry.them));
  return hit ? { id: hit.id, sameScore: sameSets(hit.sets, entry.sets), status: hit.status } : null;
}
