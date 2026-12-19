import { describe, it, expect } from 'vitest';
import { checkSet, checkMatch, games } from '../score';
import { winChance, actualScore, kFactor, rateMatch, clampLevel, nextRd } from '../rating';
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
  it('even teams are 50%', () => expect(winChance(4, 4)).toBeCloseTo(0.5));
  it('margin: 6-0 6-0 win scores 1.0', () => expect(actualScore([{a:6,b:0},{a:6,b:0}], true)).toBeCloseTo(1));
  it('K from rd', () => { expect(kFactor(1)).toBeCloseTo(0.4); expect(kFactor(0.2)).toBeCloseTo(0.1); });
  it('clamps and rd floor', () => { expect(clampLevel(7.3)).toBe(7); expect(clampLevel(0.2)).toBe(0.5); expect(nextRd(0.21)).toBe(0.2); });
  it('worked example from the plan', () => {
    const r = rateMatch({
      teamA: [{level:4.12, rd:0.40},{level:3.85, rd:0.70}],
      teamB: [{level:4.30, rd:0.25},{level:4.05, rd:0.30}],
      sets: [{a:6,b:4},{a:3,b:6},{a:6,b:3}],
    }, true);
    expect(r.scoreA).toBeCloseTo(0.861, 3);
    expect(r.expectedA).toBeCloseTo(0.41, 1);
    expect(r.a[0].delta).toBeCloseTo(0.08, 2);
    expect(r.a[1].delta).toBeCloseTo(0.13, 2);
    expect(r.b[0].delta).toBeCloseTo(-0.05, 2);
    expect(r.b[1].delta).toBeCloseTo(-0.06, 2);
  });
  it('friendly changes nothing', () => {
    const r = rateMatch({ teamA:[{level:4,rd:1},{level:4,rd:1}], teamB:[{level:4,rd:1},{level:4,rd:1}], sets:[{a:6,b:0},{a:6,b:0}], friendly:true }, true);
    expect(r.a[0].delta).toBe(0); expect(r.a[0].rdAfter).toBe(1);
  });
  it('guest match counts at half weight; guest is not rated', () => {
    const base = { teamA:[{level:4,rd:1},{level:4,rd:1}] as [any,any], sets:[{a:6,b:0},{a:6,b:0}] };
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
  it('best 8 plus capped play bonus', () => {
    const pts = [25, 20, 3, 0, 18, 10, 2, 15, 22, 0, 3, 5];
    expect(rankingScore(pts)).toBe(25+22+20+18+15+10+5+3 + 10);
    expect(rankingScore([10, 0])).toBe(12);
  });
});

describe('levels', () => {
  it('names', () => { expect(levelName(4.12)).toBe('Advanced'); expect(levelName(5)).toBe('Competition'); expect(levelName(0.5)).toBe('Beginner'); });
  it('reliability %', () => { expect(reliability(1)).toBe(0); expect(reliability(0.2)).toBe(100); });
  it('labels', () => { expect(reliabilityLabel(4)).toBe('New'); expect(reliabilityLabel(8)).toBe('Settling'); expect(reliabilityLabel(15)).toBe('Settled'); });
  it('quiz example: weekly, 2 years, volleys and lobs = 3.6', () => expect(startingLevel(2, 2, 2)).toBeCloseTo(3.6));
});
