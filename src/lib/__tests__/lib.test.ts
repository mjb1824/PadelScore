import { describe, it, expect } from 'vitest';
import { checkSet, checkMatch, games } from '../score';
import { winChance, bigSets, kFactor, rateMatch, clampLevel, nextRd } from '../rating';
import { winPoints, lossPoints, matchPoints, rankingScore } from '../points';
import { levelName, reliability, reliabilityLabel, startingLevel } from '../levels';

describe('set validation', () => {
  it.each([[6,0],[6,4],[7,5],[7,6],[8,6],[9,7],[4,6],[6,7]])('%i-%i is valid', (a,b) => expect(checkSet({a,b}).ok).toBe(true));
  it.each([[6,5],[5,3],[7,4],[8,5],[10,6],[6,6]])('%i-%i is not', (a,b) => expect(checkSet({a,b}).ok).toBe(false));
  it('super tie-break goes to 10, won by 2', () => {
    expect(checkSet({a:10,b:7,superTiebreak:true}).ok).toBe(true);
    expect(checkSet({a:12,b:10,superTiebreak:true}).ok).toBe(true);
    expect(checkSet({a:10,b:9,superTiebreak:true}).ok).toBe(false);
    expect(checkSet({a:13,b:10,superTiebreak:true}).ok).toBe(false);
  });
  it('error message matches the screen', () => {
    const r = checkMatch([{a:6,b:4},{a:6,b:5}]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/^Set 2: 6–5 isn't a finished set/);
  });
  it('match needs a winner of 2 sets', () => {
    expect(checkMatch([{a:6,b:4},{a:3,b:6}]).ok).toBe(false);
    expect(checkMatch([{a:6,b:4},{a:3,b:6},{a:10,b:7,superTiebreak:true}])).toMatchObject({ok:true,winner:'a',setsA:2,setsB:1});
    expect(checkMatch([{a:6,b:4},{a:6,b:3},{a:6,b:2}]).ok).toBe(false);
  });
  it('super tie-break counts as one game', () => {
    expect(games([{a:6,b:3},{a:3,b:6},{a:10,b:7,superTiebreak:true}])).toEqual({a:10,b:9});
  });
});

describe('rating', () => {
  const settled = (level: number) => ({ level, rd: 0.2 });
  it('even teams are 50%', () => expect(winChance(4, 4)).toBeCloseTo(0.5));
  it('K from rd', () => { expect(kFactor(1)).toBeCloseTo(0.4); expect(kFactor(0.2)).toBeCloseTo(0.1); });
  it('clamps', () => { expect(clampLevel(7.3)).toBe(7); expect(clampLevel(0.2)).toBe(0.5); });

  it('worked example: beating a stronger pair (41% chance)', () => {
    const r = rateMatch({
      teamA: [{level:4.12, rd:0.40},{level:3.85, rd:0.70}],
      teamB: [{level:4.30, rd:0.25},{level:4.05, rd:0.30}],
      sets: [{a:6,b:4},{a:3,b:6},{a:6,b:3}],
    }, true);
    expect(r.expectedA).toBeCloseTo(0.41, 2);
    expect(r.a.map((u) => u.delta)).toEqual([0.10, 0.17]);
    expect(r.b.map((u) => u.delta)).toEqual([-0.07, -0.08]);
  });

  it('rule 2: a win always raises, a loss always lowers, even when it was expected', () => {
    const lopsided = { teamA: [settled(5), settled(5)] as [any, any], teamB: [settled(2), settled(2)] as [any, any], sets: [{a:7,b:6},{a:7,b:6}] };
    const fav = rateMatch(lopsided, true);
    expect(fav.a[0].delta).toBeGreaterThan(0);
    expect(fav.b[0].delta).toBeLessThan(0);
    const close = rateMatch({ ...lopsided, sets: [{a:6,b:7},{a:7,b:5},{a:10,b:8,superTiebreak:true}] }, true);
    expect(close.a[0].delta).toBeGreaterThan(0);
    // the favourites losing narrowly still drop; the underdogs rise
    const upset = rateMatch({ ...lopsided, sets: [{a:6,b:7},{a:6,b:7}] }, false);
    expect(upset.b[0].delta).toBeGreaterThan(0);
    expect(upset.a[0].delta).toBeLessThan(0);
  });
  it('rule 2: beating a stronger pair gives a much bigger rise than beating a weaker one', () => {
    const t = (a: number, b: number) => rateMatch({ teamA: [settled(a), settled(a)], teamB: [settled(b), settled(b)], sets: [{a:6,b:4},{a:6,b:4}] }, true).a[0].delta;
    expect(t(4, 4.6)).toBeGreaterThan(3 * t(4, 3.4));
    expect(t(4, 3.4)).toBeGreaterThanOrEqual(0.01);
  });

  it('rule 3: big moves for about 10 matches, then smaller until settled', () => {
    let rd = 1; const ks: number[] = [];
    for (let i = 0; i < 20; i++) { ks.push(kFactor(rd)); rd = nextRd(rd); }
    expect(ks[9]).toBeGreaterThan(0.32); // 10th match still moves nearly as much as the first
    expect(ks[14]).toBeLessThan(0.2);
    expect(rd).toBe(0.2);
    expect(ks.every((k, i) => i === 0 || k <= ks[i - 1]!)).toBe(true);
  });

  it('rule 4: margin only counts for sets won 6-0 or 6-1', () => {
    expect(bigSets([{a:6,b:0},{a:6,b:1}], true)).toBe(2);
    expect(bigSets([{a:6,b:2},{a:7,b:5}], true)).toBe(0);
    expect(bigSets([{a:1,b:6},{a:6,b:1},{a:10,b:0,superTiebreak:true}], true)).toBe(1);
    const m = (sets: {a:number;b:number}[]) => rateMatch({ teamA: [settled(4), settled(4)], teamB: [settled(4), settled(4)], sets }, true).a[0].delta;
    expect(m([{a:6,b:2},{a:6,b:2}])).toBe(m([{a:7,b:6},{a:7,b:6}])); // 6-2 is no different from 7-6
    expect(m([{a:6,b:0},{a:6,b:1}])).toBeGreaterThan(m([{a:6,b:2},{a:6,b:2}]));
    expect(m([{a:6,b:0},{a:6,b:1}])).toBeLessThanOrEqual(m([{a:6,b:2},{a:6,b:2}]) * 1.25);
  });

  it('rule 5: partners are rated against the team average', () => {
    const r = rateMatch({ teamA: [settled(5), settled(3)], teamB: [settled(4), settled(4)], sets: [{a:4,b:6},{a:4,b:6}] }, false);
    expect(r.a[0].delta).toBe(r.a[1].delta); // the stronger partner loses no more than the weaker one
  });

  it('friendly changes nothing', () => {
    const r = rateMatch({ teamA:[{level:4,rd:1},{level:4,rd:1}], teamB:[{level:4,rd:1},{level:4,rd:1}], sets:[{a:6,b:0},{a:6,b:0}], friendly:true }, true);
    expect(r.a[0].delta).toBe(0); expect(r.a[0].rdAfter).toBe(1);
  });
  it('guest match counts at half weight; guest is not rated', () => {
    const base = { teamA:[{level:4,rd:1},{level:4,rd:1}] as [any,any], sets:[{a:6,b:3},{a:6,b:3}] };
    const full = rateMatch({ ...base, teamB:[{level:4,rd:1},{level:4,rd:1}] }, true);
    const half = rateMatch({ ...base, teamB:[{level:4,rd:1},{level:4,rd:1,guest:true}] }, true);
    expect(half.a[0].delta).toBeCloseTo(full.a[0].delta / 2, 1);
    expect(half.b[1].delta).toBe(0);
  });
});

describe('ranking points', () => {
  it('beating a 4.2 pair at 41% gives about 25', () => expect(winPoints(4.18, 0.41)).toBeCloseTo(24.7, 1));
  it('strong vs strong scores well', () => { expect(winPoints(5, 0.5)).toBe(25); expect(winPoints(3, 0.5)).toBe(15); });
  it('lopsided win barely counts, min 2', () => { expect(winPoints(2.5, 0.9)).toBeCloseTo(2.5); expect(winPoints(2, 0.95)).toBe(2); });
  it('losses', () => { expect(lossPoints(true)).toBe(3); expect(lossPoints(false)).toBe(0); });
  it('guest half, friendly zero', () => { expect(matchPoints(25, {guest:true})).toBe(12.5); expect(matchPoints(25, {friendly:true})).toBe(0); });
  it('best 4 plus capped play bonus', () => {
    const pts = [25, 20, 3, 0, 18, 10, 2, 15, 22, 0, 3, 5];
    expect(rankingScore(pts)).toBe(25+22+20+18 + 10);
    expect(rankingScore([10, 0])).toBe(12);
    expect(rankingScore([5, 5, 5, 5, 30])).toBe(30+5+5+5 + 5); // a 5th match only adds its play point
  });
});

describe('levels', () => {
  it('names', () => { expect(levelName(4.12)).toBe('Advanced'); expect(levelName(5)).toBe('Competition'); expect(levelName(0.5)).toBe('Beginner'); });
  it('reliability %', () => { expect(reliability(1)).toBe(0); expect(reliability(0.2)).toBe(100); });
  it('labels', () => { expect(reliabilityLabel(9)).toBe('New'); expect(reliabilityLabel(10)).toBe('Settling'); expect(reliabilityLabel(20)).toBe('Settled'); });
  it('quiz example: weekly, 2 years, volleys and lobs = 3.6', () => expect(startingLevel(2, 2, 2)).toBeCloseTo(3.6));
});
