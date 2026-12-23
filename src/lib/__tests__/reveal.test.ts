import { describe, expect, it } from 'vitest';
import { firstSeen, resultToReveal } from '../reveal.ts';

const m = (id: string, confirmedAt: string | null, over = {}) => ({ id, status: confirmedAt ? 'confirmed' : 'pending', kind: 'competitive', confirmedAt, ...over });

describe('revealing a new level', () => {
  const old = m('old', '2027-01-04T20:00:00Z'), fresh = m('fresh', '2027-01-05T09:00:00Z');
  it('reveals a match confirmed since the last result seen', () => {
    expect(resultToReveal([old, fresh], old.confirmedAt)?.id).toBe('fresh');
    expect(resultToReveal([old, fresh], fresh.confirmedAt)).toBeNull();
  });
  it('compares times, not text', () => {
    expect(resultToReveal([m('x', '2027-01-04T20:00:00+00:00')], '2027-01-04T20:00:00Z')).toBeNull();
  });
  it('picks the newest when several came in', () => expect(resultToReveal([fresh, old], '2027-01-01T00:00:00Z')?.id).toBe('fresh'));
  it('never reveals a match still waiting, or a friendly', () => {
    expect(resultToReveal([m('p', null), m('f', '2027-01-05T09:00:00Z', { kind: 'friendly' })], '')).toBeNull();
  });
  it('a new device does not replay old results, but a new player sees their first', () => {
    expect(resultToReveal([old], null)).toBeNull();
    expect(firstSeen([old, fresh, m('p', null)])).toBe(fresh.confirmedAt);
    expect(firstSeen([])).toBe('');
    expect(resultToReveal([old], '')?.id).toBe('old');
  });
});
