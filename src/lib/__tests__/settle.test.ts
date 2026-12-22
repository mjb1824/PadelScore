import { describe, expect, it } from 'vitest';
import { crewRanking } from '../points';
import { crewsForMatch, hoursToAuto, seasonOf, settleMatch, settleState, SettleSlot, teamsOk } from '../settle';

const slot = (n: 1 | 2 | 3 | 4, level: number, rd: number, extra: Partial<SettleSlot> = {}): SettleSlot =>
  ({ slot: n, playerId: `p${n}`, level, rd, confirmed: false, ...extra });
const plan = [slot(1, 4.12, 0.4, { confirmed: true }), slot(2, 3.85, 0.7), slot(3, 4.3, 0.25), slot(4, 4.05, 0.3)];
const sets = [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 6, b: 3 }];
const at = '2026-12-16T18:30:00Z';

describe('who must confirm', () => {
  const now = new Date('2026-12-16T20:00:00Z');
  it('waits for the other team; the logger counts for their own', () => {
    expect(settleState({ playedAt: at, createdAt: at, slots: plan }, now)).toBe('waiting');
    expect(settleState({ playedAt: at, createdAt: at, slots: plan.map((s) => s.slot === 2 ? { ...s, confirmed: true } : s) }, now)).toBe('waiting');
  });
  it('one opponent is enough', () => {
    expect(settleState({ playedAt: at, createdAt: at, slots: plan.map((s) => s.slot === 4 ? { ...s, confirmed: true } : s) }, now)).toBe('ready');
  });
  it('processed after 24 h with no reply', () => {
    expect(settleState({ playedAt: at, createdAt: at, slots: plan }, new Date('2026-12-17T18:30:00Z'))).toBe('auto');
    expect(hoursToAuto({ playedAt: at, createdAt: at }, now)).toBe(23);
  });
  it('entered over 7 days late: everyone confirms, never automatic', () => {
    const late = { playedAt: '2026-12-01T18:00:00Z', createdAt: at };
    expect(settleState({ ...late, slots: plan.map((s) => s.slot === 4 ? { ...s, confirmed: true } : s) }, new Date('2027-01-30T00:00:00Z'))).toBe('waiting');
    expect(settleState({ ...late, slots: plan.map((s) => ({ ...s, confirmed: true })) }, now)).toBe('ready');
    expect(hoursToAuto(late, now)).toBeNull();
  });
  it('a guest cannot confirm, so each team needs someone on the app', () => {
    expect(teamsOk([slot(1, 4, 1), slot(2, 4, 1), slot(3, 4, 1, { playerId: null }), slot(4, 4, 1, { playerId: null })])).toBe(false);
    expect(teamsOk([slot(1, 4, 1), slot(2, 4, 1, { playerId: null }), slot(3, 4, 1, { playerId: null }), slot(4, 4, 1)])).toBe(true);
    const guestsOnly = plan.map((s) => (s.slot === 4 ? { ...s, playerId: null, confirmed: true } : s));
    expect(settleState({ playedAt: at, createdAt: at, slots: guestsOnly }, now)).toBe('waiting');
  });
});

describe('settling a match', () => {
  it("plan's worked example: levels and about 25 points for beating a 4.18 pair", () => {
    const r = settleMatch({ playedAt: at, createdAt: at, kind: 'competitive', slots: plan, sets });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.winnerTeam).toBe(1);
    expect(r.players.map((p) => +(p.levelAfter - p.levelBefore).toFixed(2))).toEqual([0.10, 0.17, -0.07, -0.08]);
    expect(r.players[0].points).toBeCloseTo(24.6, 1);
    expect(r.players[2].points).toBe(3); // lost, but won a set
    expect(r.season).toBe('2026-12');
  });
  it('guest: half weight and half points, guest rated at their partner\'s level and not changed', () => {
    const slots = plan.map((s) => (s.slot === 4 ? { ...s, playerId: null } : s));
    const full = settleMatch({ playedAt: at, createdAt: at, kind: 'competitive', slots: plan, sets });
    const half = settleMatch({ playedAt: at, createdAt: at, kind: 'competitive', slots, sets });
    if (!full.ok || !half.ok) throw new Error('should settle');
    expect(half.weight).toBe(0.5);
    expect(half.players[3].levelAfter).toBe(half.players[3].levelBefore);
    expect(half.players[0].points).toBeLessThan(full.players[0].points);
  });
  it('friendly: no level change, no points', () => {
    const r = settleMatch({ playedAt: at, createdAt: at, kind: 'friendly', slots: plan, sets });
    if (!r.ok) throw new Error('should settle');
    expect(r.players.every((p) => p.levelAfter === p.levelBefore && p.points === 0)).toBe(true);
  });
  it('an invalid score is refused', () => {
    expect(settleMatch({ playedAt: at, createdAt: at, kind: 'competitive', slots: plan, sets: [{ a: 6, b: 5 }, { a: 6, b: 4 }] }).ok).toBe(false);
  });
  it('season follows Israel time', () => expect(seasonOf('2026-12-31T22:30:00Z')).toBe('2027-01'));
});

describe('crew ranking', () => {
  it('counts for a crew when 3 of 4 are members', () => {
    expect(crewsForMatch(['a', 'b', 'c', null], { x: ['a', 'b', 'c'], y: ['a', 'b'] }, 'competitive')).toEqual(['x']);
  });
  const pts = (id: string, ...p: number[]) => p.map((points) => ({ playerId: id, points }));
  it('orders by score, then fewer matches', () => {
    const r = crewRanking([...pts('a', 10, 0, 0), ...pts('b', 9, 0, 0), ...pts('c', 5, 3, 1, 0)], ['a', 'b', 'c']);
    expect(r.ranked.map((x) => [x.playerId, x.score])).toEqual([['a', 13], ['c', 13], ['b', 12]]);
  });
  it('needs 3 matches in the month to be ranked; the rest wait, most matches first', () => {
    const r = crewRanking([...pts('a', 25, 25), ...pts('b', 2, 0, 0), ...pts('c', 30)], ['a', 'b', 'c', 'd']);
    expect(r.ranked.map((x) => x.playerId)).toEqual(['b']);
    expect(r.notYet.map((x) => [x.playerId, x.matches])).toEqual([['a', 2], ['c', 1], ['d', 0]]);
  });
});
