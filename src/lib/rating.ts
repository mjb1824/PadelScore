// Level maths from the plan's "Level and rating system". Pure functions only; never duplicate elsewhere.
import { games, type SetScore } from './score.ts';
import { round2 } from './levels.ts';

export type Player = { level: number; rd: number; guest?: boolean };
export type Match = { teamA: [Player, Player]; teamB: [Player, Player]; sets: SetScore[]; friendly?: boolean };

export const teamLevel = (t: [Player, Player]) => (t[0].level + t[1].level) / 2;

/** Chance that team A wins: E_A = 1 / (1 + 10^((L_B - L_A) / 1.2)). */
export function winChance(levelA: number, levelB: number): number {
  return 1 / (1 + Math.pow(10, (levelB - levelA) / 1.2));
}

/** Actual result for team A, counting the margin: S_A = 0.7·W_A + 0.3·g_A/(g_A+g_B). */
export function actualScore(sets: SetScore[], aWon: boolean): number {
  const g = games(sets);
  return 0.7 * (aWon ? 1 : 0) + 0.3 * (g.a / (g.a + g.b));
}

/** Per-player K: 0.10 + 0.30·(rd − 0.20)/0.80. */
export const kFactor = (rd: number) => 0.1 + (0.3 * (rd - 0.2)) / 0.8;

export const clampLevel = (x: number) => Math.min(7.0, Math.max(0.5, x));
export const nextRd = (rd: number) => Math.max(0.2, rd * 0.9);

/** Weight: 1 normally, 0.5 when any player is a guest, 0 for a friendly. */
export function matchWeight(m: Match): number {
  if (m.friendly) return 0;
  return [...m.teamA, ...m.teamB].some((p) => p.guest) ? 0.5 : 1;
}

export type Update = { before: number; after: number; delta: number; rdAfter: number };

export function rateMatch(m: Match, aWon: boolean): { a: [Update, Update]; b: [Update, Update]; expectedA: number; scoreA: number } {
  const E = winChance(teamLevel(m.teamA), teamLevel(m.teamB));
  const S = actualScore(m.sets, aWon);
  const w = matchWeight(m);
  const upd = (p: Player, diff: number): Update => {
    if (p.guest || w === 0) return { before: p.level, after: p.level, delta: 0, rdAfter: p.rd };
    const delta = round2(kFactor(p.rd) * diff * w);
    const after = round2(clampLevel(p.level + delta));
    return { before: p.level, after, delta: round2(after - p.level), rdAfter: round2(nextRd(p.rd)) };
  };
  return {
    a: [upd(m.teamA[0], S - E), upd(m.teamA[1], S - E)],
    b: [upd(m.teamB[0], E - S), upd(m.teamB[1], E - S)],
    expectedA: E,
    scoreA: S,
  };
}
