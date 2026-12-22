// Fixes from the 22 Dec review.
import { describe, expect, it } from 'vitest';
import { dayIL, entryDays, playedOn } from '../match.ts';
import { safePath } from '../path.ts';
import { crewsForMatch, needsConfirmFrom, type SettleSlot } from '../settle.ts';

const slot = (n: 1 | 2 | 3 | 4, playerId: string | null, confirmed = false): SettleSlot => ({ slot: n, playerId, level: 3, rd: 1, confirmed });
const slots = [slot(1, 'a', true), slot(2, 'b'), slot(3, 'c'), slot(4, null)];

describe('friendlies and the crew ranking', () => {
  const members = { crew: ['a', 'b', 'c'] };
  it('counts a competitive match, not a friendly', () => {
    expect(crewsForMatch(['a', 'b', 'c', null], members, 'competitive')).toEqual(['crew']);
    expect(crewsForMatch(['a', 'b', 'c', null], members, 'friendly')).toEqual([]);
  });
});

describe('who still has to confirm', () => {
  const onTime = { playedAt: '2026-12-20T18:00:00Z', createdAt: '2026-12-20T20:00:00Z', slots };
  const late = { ...onTime, createdAt: '2026-12-29T20:00:00Z' };
  it('one per team is enough', () => {
    expect(needsConfirmFrom(onTime, 'a')).toBe(false);
    expect(needsConfirmFrom(onTime, 'b')).toBe(false);
    expect(needsConfirmFrom(onTime, 'c')).toBe(true);
  });
  it('a late entry needs everyone on the app', () => {
    expect(needsConfirmFrom(late, 'a')).toBe(false);
    expect(needsConfirmFrom(late, 'b')).toBe(true);
  });
  it('never someone outside the match', () => expect(needsConfirmFrom(late, 'z')).toBe(false));
});

describe('where to go after sign-in', () => {
  it('keeps paths inside the app', () => expect(safePath('/c/abc123')).toBe('/c/abc123'));
  it('refuses other sites', () => {
    for (const p of ['//evil.example', '/\\evil.example', 'https://evil.example', '', null, undefined]) expect(safePath(p)).toBeNull();
  });
});

describe('entering a match from the past week', () => {
  const now = new Date('2026-12-23T22:30:00Z'); // already Thursday 24 Dec in Israel
  it('offers today and the 6 days before, by the day in Israel', () => {
    expect(entryDays(now).map((d) => d.label)).toEqual(['Today', 'Yesterday', 'Tue 22', 'Mon 21', 'Sun 20', 'Sat 19', 'Fri 18']);
  });
  it('labels match the day that is recorded', () => {
    for (const { daysAgo, label } of entryDays(now).slice(2)) expect(Number(dayIL(playedOn(daysAgo, now).toISOString()).slice(8))).toBe(Number(label.split(' ')[1]));
  });
  it('even the oldest still needs only one confirmation per team', () => {
    const oldest = entryDays(now).at(-1)!.daysAgo;
    expect(needsConfirmFrom({ playedAt: playedOn(oldest, now).toISOString(), createdAt: now.toISOString(), slots }, 'b')).toBe(false);
  });
});
