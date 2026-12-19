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
/** Matches that count towards the monthly ranking (Marco, 19 Dec: 4, down from 8). */
export const BEST_OF = 4;
/** Attendance bonus: 1 point per match played in the month, up to this many. */
export const PLAY_BONUS_MAX = 10;
/** Ranking score: best 4 match points of the month + 1 per match played, capped at 10. */
export function rankingScore(matchPointsThisMonth: number[]): number {
  const best = [...matchPointsThisMonth].sort((x, y) => y - x).slice(0, BEST_OF);
  const sum = best.reduce((s, p) => s + p, 0);
  return Math.round((sum + Math.min(PLAY_BONUS_MAX, matchPointsThisMonth.length)) * 10) / 10;
}

/** Matches a player needs in the month to appear in the crew ranking (Marco, 19 Dec). */
export const MIN_MATCHES_TO_RANK = 3;

export type RankingRow = { playerId: string; score: number; matches: number };
/**
 * A crew's monthly ranking from its ranking_points rows: players with at least 3 matches this month,
 * highest score first, ties to fewer matches played. Everyone else is listed in notYet, most matches first.
 */
export function crewRanking(rows: { playerId: string; points: number }[], members: string[] = []): { ranked: RankingRow[]; notYet: RankingRow[] } {
  const by = new Map<string, number[]>(members.map((m) => [m, []]));
  for (const r of rows) by.set(r.playerId, [...(by.get(r.playerId) ?? []), r.points]);
  const all = [...by.entries()].map(([playerId, pts]) => ({ playerId, score: rankingScore(pts), matches: pts.length }));
  return {
    ranked: all.filter((r) => r.matches >= MIN_MATCHES_TO_RANK).sort((x, y) => y.score - x.score || x.matches - y.matches),
    notYet: all.filter((r) => r.matches < MIN_MATCHES_TO_RANK).sort((x, y) => y.matches - x.matches || y.score - x.score),
  };
}
