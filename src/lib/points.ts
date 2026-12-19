// Monthly crew ranking points (agreed 18 Dec).
export function winPoints(oppAvgLevel: number, winChance: number): number {
  return Math.max(2, oppAvgLevel * 10 * (1 - winChance));
}
export function lossPoints(wonASet: boolean): number {
  return wonASet ? 3 : 0;
}
export type MatchPoints = { points: number };
/** Apply friendly (0) and guest (half) rules. */
export function matchPoints(base: number, opts: { friendly?: boolean; guest?: boolean } = {}): number {
  if (opts.friendly) return 0;
  return Math.round((opts.guest ? base / 2 : base) * 10) / 10;
}
/** Ranking score: best 8 match points of the month + 1 per match played, capped at 10. */
export function rankingScore(matchPointsThisMonth: number[]): number {
  const best = [...matchPointsThisMonth].sort((x, y) => y - x).slice(0, 8);
  const sum = best.reduce((s, p) => s + p, 0);
  return Math.round((sum + Math.min(10, matchPointsThisMonth.length)) * 10) / 10;
}
