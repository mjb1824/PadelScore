// Level maths. Pure functions only; never duplicate elsewhere.
// Rules agreed with Marco, 19 Dec:
//  1. Your level starts from the sign-up questions and then comes only from results.
//  2. A win always raises your level and a loss always lowers it. Beating a much weaker pair still gives a
//     small rise; beating a stronger pair gives a much bigger one.
//  3. Levels move a lot for about the first 10 matches, then less as reliability grows. Opponent strength always counts.
//  4. The score margin only adds a small bonus, for sets won 6–0 or 6–1.
//  5. Both partners are rated against the team average, so a weaker partner doesn't cost anyone.
//  6. Repeat matches between the same players count the same.
import { type SetScore } from './score.ts';
import { round2 } from './levels.ts';

export type Player = { level: number; rd: number; guest?: boolean };
export type Match = { teamA: [Player, Player]; teamB: [Player, Player]; sets: SetScore[]; friendly?: boolean };

export const teamLevel = (t: [Player, Player]) => (t[0].level + t[1].level) / 2;

/** Chance that team A wins: E_A = 1 / (1 + 10^((L_B - L_A) / 1.2)). */
export function winChance(levelA: number, levelB: number): number {
  return 1 / (1 + Math.pow(10, (levelB - levelA) / 1.2));
}

/** Sets the winners took 6–0 or 6–1 (a super tie-break never counts). */
export function bigSets(sets: SetScore[], aWon: boolean): number {
  return sets.filter((s) => !s.superTiebreak && (aWon ? s.a === 6 && s.b <= 1 : s.b === 6 && s.a <= 1)).length;
}
/** Each 6–0 or 6–1 set adds 10% to the change, for both teams. */
export const MARGIN_BONUS_PER_SET = 0.1;
export const marginFactor = (sets: SetScore[], aWon: boolean) => 1 + MARGIN_BONUS_PER_SET * bigSets(sets, aWon);

/** Per-player K: 0.10 + 0.30·(rd − 0.20)/0.80, so 0.40 when new and 0.10 when settled. */
export const kFactor = (rd: number) => 0.1 + (0.3 * (rd - 0.2)) / 0.8;

export const clampLevel = (x: number) => Math.min(7.0, Math.max(0.5, x));

/**
 * rd after a match. It falls slowly for the first 10 matches (1.00 → 0.80, K 0.40 → 0.33), so new players
 * move fast while their level is found, then by 15% a match until it settles at 0.20.
 */
export const RD_FAST_UNTIL = 0.8;
export function nextRd(rd: number): number {
  if (rd > RD_FAST_UNTIL + 1e-9) return round2(Math.max(RD_FAST_UNTIL, rd - 0.02));
  return Math.max(0.2, round2(rd * 0.85));
}

/** Weight: 1 normally, 0.5 when any player is a guest, 0 for a friendly. */
export function matchWeight(m: Match): number {
  if (m.friendly) return 0;
  return [...m.teamA, ...m.teamB].some((p) => p.guest) ? 0.5 : 1;
}

/** Smallest change a counted result can make, so a win always shows as a rise and a loss as a drop. */
export const MIN_CHANGE = 0.01;

export type Update = { before: number; after: number; delta: number; rdAfter: number };

export function rateMatch(m: Match, aWon: boolean): { a: [Update, Update]; b: [Update, Update]; expectedA: number; margin: number } {
  const E = winChance(teamLevel(m.teamA), teamLevel(m.teamB));
  const w = matchWeight(m);
  const margin = marginFactor(m.sets, aWon);
  // Result minus expectation: positive for the winners, negative for the losers, never zero.
  const surpriseA = (aWon ? 1 : 0) - E;
  const upd = (p: Player, surprise: number): Update => {
    if (p.guest || w === 0) return { before: p.level, after: p.level, delta: 0, rdAfter: p.rd };
    const raw = kFactor(p.rd) * surprise * w * margin;
    const delta = Math.sign(raw) * Math.max(MIN_CHANGE, round2(Math.abs(raw)));
    const after = round2(clampLevel(p.level + delta));
    return { before: p.level, after, delta: round2(after - p.level), rdAfter: nextRd(p.rd) };
  };
  return {
    a: [upd(m.teamA[0], surpriseA), upd(m.teamA[1], surpriseA)],
    b: [upd(m.teamB[0], -surpriseA), upd(m.teamB[1], -surpriseA)],
    expectedA: E,
    margin,
  };
}
