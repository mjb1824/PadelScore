// The sample data (./sample) as the same screen models the live data uses, for "Look around with sample data".
import { ChartPoint, CrewView, MatchView, Person, Profile } from './models';
import { chart, crew, pending, players, recent } from './sample';

export const SAMPLE_ME = 'me';

const person = (id: string): Person => {
  const p = players[id]!;
  const [first, second] = p.name.split(' ');
  return { id, name: p.name, short: second ? `${first} ${second[0]}.` : first!, initials: p.initials, level: p.level, rd: p.rd };
};

export const sampleProfile = (id: string): Profile => {
  const p = players[id] ?? players.amit!;
  return {
    id: p.id, name: p.name, initials: p.initials, level: p.level, rd: p.rd, matches: p.matches, hand: p.hand, side: p.side,
    since: p.since, followers: p.followers ?? 0, following: p.following ?? 0, crews: p.crews ?? 1,
    sharedCrew: id === 'me' ? null : crew.name, iFollow: false,
  };
};

export const sampleChart = (): ChartPoint[] => chart;

export const sampleMatches = (): { pending: MatchView[]; recent: MatchView[] } => ({
  pending: [{
    id: pending.id, playedAt: '', dateLabel: pending.when, club: 'Padel Israel TAU', kind: 'competitive', status: 'pending',
    us: [person(pending.us[0]), person(pending.us[1])], them: [person(pending.them[0]), person(pending.them[1])], sets: pending.sets,
    won: false, byName: pending.by, waitingForMe: true, autoInHours: 18, preview: { before: 4.12, after: 4.07 },
  }],
  recent: recent.map((m) => ({
    id: m.id, playedAt: '', dateLabel: m.date, club: m.club, kind: 'competitive', status: 'confirmed',
    us: [person(m.us[0]), person(m.us[1])], them: [person(m.them[0]), person(m.them[1])], sets: m.sets,
    won: m.won, byName: 'you', waitingForMe: false, autoInHours: null, levelBefore: 4.12 - m.delta, levelAfter: 4.12,
  })),
});

export const sampleCrews = (): CrewView[] => [{
  id: 'c1', name: crew.name, club: crew.club, inviteCode: 'tuesday1', month: crew.month, daysLeft: crew.daysLeft, members: crew.ranking.length,
  ranking: crew.ranking.map((r) => ({ id: r.id, name: players[r.id]!.name, initials: players[r.id]!.initials, level: players[r.id]!.level, points: r.points, matches: r.matches, move: r.move })),
  notYet: [],
}];

export const samplePlayers = () => Object.values(players).filter((p) => p.id !== 'me').map((p) => ({ id: p.id, name: p.name, level: p.level, rd: p.rd }));
