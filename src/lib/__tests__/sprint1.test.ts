import { describe, expect, it } from 'vitest';
import { disputeStage } from '../dispute';
import { findDuplicate, recentPlayers, swapPartners } from '../match';
import { sameSets, setsText, typeDigit } from '../score';

/** Type a string of keys from box 0, the way the Enter score keypad does. Boxes go set1 a, set1 b, set2 a, ... */
function typeAll(keys: string, stbThird = false): string[] {
  const boxes = ['', '', '', '', '', ''];
  let at = 0;
  const press = (k: string) => {
    const other = boxes[at % 2 === 0 ? at + 1 : at - 1]!;
    const r = typeDigit(boxes[at]!, other, k, stbThird && at >= 4);
    boxes[at] = r.value;
    if (r.move) at = Math.min(5, at + 1);
    if (r.carry) press(r.carry);
  };
  for (const k of keys) press(k);
  return boxes;
}

describe('Enter score keypad', () => {
  it('jumps after one digit for normal scores', () => {
    expect(typeAll('6463')).toEqual(['6', '4', '6', '3', '', '']);
  });
  it('a 1 followed by a digit that makes no two-digit score goes to the next box (6-1, 1-6)', () => {
    expect(typeAll('6116')).toEqual(['6', '1', '1', '6', '', '']);
  });
  it('two-digit games in a normal set: 10-8, 11-9', () => {
    expect(typeAll('108119')).toEqual(['10', '8', '11', '9', '', '']);
  });
  it('8-10 waits after the 1 because 8-1 is not a finished set', () => {
    expect(typeAll('810')).toEqual(['8', '10', '', '', '', '']);
  });
  it('super tie-break: 10-8 and 7-10', () => {
    expect(typeAll('6436108', true)).toEqual(['6', '4', '3', '6', '10', '8']);
    expect(typeAll('6436710', true)).toEqual(['6', '4', '3', '6', '7', '10']);
  });
  it('typing into a full box starts it again', () => {
    expect(typeDigit('6', '4', '7')).toEqual({ value: '7', move: true });
    expect(typeDigit('10', '8', '6')).toEqual({ value: '6', move: true });
  });
  it('compares and prints sets', () => {
    expect(sameSets([{ a: 6, b: 4 }, { a: 6, b: 3 }], [{ a: 6, b: 4 }, { a: 6, b: 3 }])).toBe(true);
    expect(sameSets([{ a: 6, b: 4 }, { a: 6, b: 3 }], [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 10, b: 8, superTiebreak: true }])).toBe(false);
    expect(setsText([{ a: 6, b: 4 }, { a: 10, b: 8 }])).toBe('6-4 10-8');
  });
});

describe('Swap partners', () => {
  it('cycles through the three ways to split four players, you stay first', () => {
    const a = swapPartners(['me', 'A', 'B', 'C'] as [string, string, string, string]);
    expect(a).toEqual(['me', 'B', 'C', 'A']);
    const b = swapPartners(a);
    expect(b).toEqual(['me', 'C', 'A', 'B']);
    expect(swapPartners(b)).toEqual(['me', 'A', 'B', 'C']);
  });
});

describe('Recent players', () => {
  const m = (...ps: [string | null, string][]) => ps.map(([playerId, name]) => ({ playerId, name }));
  it('most played with first, then most recent; guests by name; never me', () => {
    const r = recentPlayers([
      m(['me', 'Me'], ['yoni', 'Yoni'], ['amit', 'Amit'], [null, 'Dana']),
      m(['me', 'Me'], ['noa', 'Noa'], ['amit', 'Amit'], [null, 'dana ']),
      m(['me', 'Me'], ['yoni', 'Yoni'], ['amit', 'Amit'], ['gal', 'Gal']),
    ], 'me');
    expect(r.map((p) => p.name)).toEqual(['Amit', 'Yoni', 'Dana', 'Noa', 'Gal']);
    expect(recentPlayers([], 'me')).toEqual([]);
  });
  it('keeps the top n', () => {
    expect(recentPlayers([m(['a', 'A'], ['b', 'B'], ['c', 'C'])], 'me', 2)).toHaveLength(2);
  });
});

describe('Double entry', () => {
  const entry = { playedAt: '2026-12-19T19:00:00Z', us: ['me', 'yoni'], them: ['amit', null], sets: [{ a: 6, b: 4 }, { a: 6, b: 3 }] };
  const cand = { id: 'm1', playedAt: '2026-12-19T18:30:00Z', status: 'pending', us: ['yoni', 'me'], them: [null, 'amit'], sets: [{ a: 6, b: 4 }, { a: 6, b: 3 }] };
  it('same four, same teams, same day: same score', () => {
    expect(findDuplicate(entry, [cand])).toEqual({ id: 'm1', sameScore: true, status: 'pending' });
  });
  it('a different score is still the same match', () => {
    expect(findDuplicate(entry, [{ ...cand, sets: [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 10, b: 8, superTiebreak: true }] }])?.sameScore).toBe(false);
  });
  it('swapped partners, another day or a voided match are different matches', () => {
    expect(findDuplicate(entry, [{ ...cand, us: ['me', 'amit'], them: ['yoni', null] }])).toBeNull();
    expect(findDuplicate(entry, [{ ...cand, playedAt: '2026-12-18T19:00:00Z' }])).toBeNull();
    expect(findDuplicate(entry, [{ ...cand, status: 'void' }])).toBeNull();
  });
  it('days are Israel days: 23:30 Israel and 00:30 the next night differ', () => {
    // 21:30Z = 23:30 Israel (UTC+2 in December), 22:30Z = 00:30 next day.
    expect(findDuplicate({ ...entry, playedAt: '2026-12-19T22:30:00Z' }, [{ ...cand, playedAt: '2026-12-19T21:30:00Z' }])).toBeNull();
  });
});

describe('Score disputes', () => {
  const at = '2026-12-19T18:00:00Z';
  const h = (n: number) => new Date(Date.parse(at) + n * 3600_000);
  it('reminders at 24 h and 48 h, then a crew admin can pick', () => {
    expect(disputeStage(at, h(1))).toEqual({ reminders: 0, adminCanPick: false, hoursToAdmin: 47 });
    expect(disputeStage(at, h(24))).toEqual({ reminders: 1, adminCanPick: false, hoursToAdmin: 24 });
    expect(disputeStage(at, h(48))).toEqual({ reminders: 2, adminCanPick: true, hoursToAdmin: 0 });
    expect(disputeStage(at, h(500)).reminders).toBe(2);
  });
});
