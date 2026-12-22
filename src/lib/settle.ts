// What happens when a match is validated: who must confirm, the level changes and the crew ranking points.
// Pure functions only. The settle-match server function and the screens' previews both call these.
import { lossPoints, matchPoints, winPoints } from './points.ts';
import { rateMatch, teamLevel, winChance } from './rating.ts';
import { checkMatch, type SetScore } from './score.ts';

export type SlotNo = 1 | 2 | 3 | 4; // 1-2 team 1, 3-4 team 2
export type SettleSlot = {
  slot: SlotNo;
  playerId: string | null; // null for a guest
  level: number; // current level; ignored for a guest
  rd: number;
  confirmed: boolean;
};
export type SettleInput = {
  playedAt: string;
  createdAt: string;
  kind: 'competitive' | 'friendly';
  slots: SettleSlot[];
  sets: SetScore[];
};

const HOUR = 3600_000;
export const AUTO_AFTER_HOURS = 24;
export const LATE_ENTRY_DAYS = 7;

export const teamOf = (slot: number) => (slot <= 2 ? 1 : 2);

/** Each team needs a registered player, so someone on it can confirm. */
export function teamsOk(slots: { slot: number; playerId: string | null }[]): boolean {
  return slots.length === 4 && [1, 2].every((t) => slots.some((s) => teamOf(s.slot) === t && s.playerId));
}

export type SettleState = 'ready' | 'auto' | 'waiting';

/** Entered more than 7 days after it was played: every registered player confirms, and it's never automatic. */
const isLate = (m: Pick<SettleInput, 'playedAt' | 'createdAt'>) =>
  Date.parse(m.createdAt) - Date.parse(m.playedAt) > LATE_ENTRY_DAYS * 24 * HOUR;

/**
 * A match validates once one registered player from each team has confirmed (the logger counts for their team),
 * or 24 h after it was logged with no reply. A match entered more than 7 days after it was played needs every
 * registered player to confirm, and is never processed automatically.
 */
export function settleState(m: Pick<SettleInput, 'playedAt' | 'createdAt' | 'slots'>, now: Date): SettleState {
  const reg = m.slots.filter((s) => s.playerId);
  if (isLate(m)) return reg.every((s) => s.confirmed) ? 'ready' : 'waiting';
  const both = [1, 2].every((t) => reg.some((s) => teamOf(s.slot) === t && s.confirmed));
  if (both) return 'ready';
  return now.getTime() - Date.parse(m.createdAt) >= AUTO_AFTER_HOURS * HOUR ? 'auto' : 'waiting';
}

/** Does this pending match need this player's confirmation? One per team is enough, except for a late entry. */
export function needsConfirmFrom(m: Pick<SettleInput, 'playedAt' | 'createdAt' | 'slots'>, playerId: string): boolean {
  const mine = m.slots.find((s) => s.playerId === playerId);
  if (!mine || mine.confirmed) return false;
  return isLate(m) || !m.slots.some((s) => teamOf(s.slot) === teamOf(mine.slot) && s.confirmed);
}

/** Hours left before a pending match is processed on its own, or null if it never will be. */
export function hoursToAuto(m: Pick<SettleInput, 'playedAt' | 'createdAt'>, now: Date): number | null {
  if (isLate(m)) return null;
  return Math.max(0, Math.ceil((Date.parse(m.createdAt) + AUTO_AFTER_HOURS * HOUR - now.getTime()) / HOUR));
}

/** Ranking month in Israel, e.g. '2027-01'. */
export function seasonOf(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit' }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}`;
}

export type PlayerResult = { slot: SlotNo; playerId: string | null; levelBefore: number; levelAfter: number; rdBefore: number; rdAfter: number; won: boolean; points: number };
export type Settled =
  | { ok: true; winnerTeam: 1 | 2; expectedTeam1: number; weight: number; season: string; players: PlayerResult[] }
  | { ok: false; reason: string };

/** A guest has no level yet: rate them at their partner's level. */
function filled(slots: SettleSlot[]): SettleSlot[] {
  const by = (n: number) => slots.find((s) => s.slot === n)!;
  return slots.map((s) => {
    if (s.playerId) return s;
    const partner = by(s.slot % 2 === 1 ? s.slot + 1 : s.slot - 1);
    return { ...s, level: partner.level, rd: partner.rd };
  });
}

/** Level changes and ranking points for every player in a validated match. */
export function settleMatch(m: SettleInput): Settled {
  if (!teamsOk(m.slots)) return { ok: false, reason: 'Each team needs two players, one of them on the app.' };
  const check = checkMatch(m.sets);
  if (!check.ok) return { ok: false, reason: check.message };
  const s = filled([...m.slots].sort((x, y) => x.slot - y.slot));
  const p = (x: SettleSlot) => ({ level: x.level, rd: x.rd, guest: !x.playerId });
  const friendly = m.kind === 'friendly';
  const match = { teamA: [p(s[0]), p(s[1])] as [ReturnType<typeof p>, ReturnType<typeof p>], teamB: [p(s[2]), p(s[3])] as [ReturnType<typeof p>, ReturnType<typeof p>], sets: m.sets, friendly };
  const aWon = check.winner === 'a';
  const r = rateMatch(match, aWon);
  const guest = s.some((x) => !x.playerId);
  const levelA = teamLevel(match.teamA), levelB = teamLevel(match.teamB);
  const chanceA = winChance(levelA, levelB);
  const setWon = (team: 1 | 2) => m.sets.some((x) => (team === 1 ? x.a > x.b : x.b > x.a));
  const pointsFor = (team: 1 | 2) => {
    const won = (team === 1) === aWon;
    const base = won ? winPoints(team === 1 ? levelB : levelA, team === 1 ? chanceA : 1 - chanceA) : lossPoints(setWon(team));
    return matchPoints(base, { friendly, guest });
  };
  const ups = [r.a[0], r.a[1], r.b[0], r.b[1]];
  return {
    ok: true,
    winnerTeam: aWon ? 1 : 2,
    expectedTeam1: chanceA,
    weight: friendly ? 0 : guest ? 0.5 : 1,
    season: seasonOf(m.playedAt),
    players: s.map((x, i) => {
      const team = teamOf(x.slot) as 1 | 2;
      return {
        slot: x.slot, playerId: x.playerId,
        levelBefore: ups[i].before, levelAfter: ups[i].after, rdBefore: x.rd, rdAfter: ups[i].rdAfter,
        won: (team === 1) === aWon, points: pointsFor(team),
      };
    }),
  };
}

/**
 * Crews whose ranking the match counts for: at least 3 of the 4 players are members. A friendly counts for none,
 * so it earns no attendance point and doesn't help anyone reach the 3 matches needed to be ranked.
 */
export function crewsForMatch(playerIds: (string | null)[], members: Record<string, string[]>, kind: SettleInput['kind']): string[] {
  if (kind === 'friendly') return [];
  return Object.entries(members)
    .filter(([, ids]) => playerIds.filter((p) => p && ids.includes(p)).length >= 3)
    .map(([crewId]) => crewId);
}
