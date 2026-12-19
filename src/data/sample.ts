// Sample data until Supabase is connected. Shapes mirror the plan's tables.
import { SetScore } from '@/lib/score';

export type PlayerRow = { id: string; name: string; initials: string; level: number; rd: number; matches: number; hand?: 'right' | 'left'; side?: 'right' | 'left' | 'both'; city?: string; since?: string; followers?: number; following?: number; crews?: number; guest?: boolean };

export const players: Record<string, PlayerRow> = {
  me: { id: 'me', name: 'Marco B.', initials: 'MB', level: 4.12, rd: 0.49, matches: 8, hand: 'right', side: 'left', city: 'Tel Aviv', since: 'Dec 2026', followers: 12, following: 15, crews: 1 },
  yoni: { id: 'yoni', name: 'Yoni L.', initials: 'YL', level: 3.9, rd: 0.6, matches: 7 },
  amit: { id: 'amit', name: 'Amit Shalev', initials: 'AS', level: 4.3, rd: 0.26, matches: 86, hand: 'right', side: 'right', city: 'Tel Aviv', since: 'Mar 2026', followers: 48, following: 37, crews: 2 },
  noa: { id: 'noa', name: 'Noa R.', initials: 'NR', level: 4.05, rd: 0.3, matches: 8 },
  daniel: { id: 'daniel', name: 'Daniel K.', initials: 'DK', level: 3.98, rd: 0.4, matches: 9 },
  tal: { id: 'tal', name: 'Tal M.', initials: 'TM', level: 4.24, rd: 0.5, matches: 6 },
  shira: { id: 'shira', name: 'Shira B.', initials: 'SB', level: 3.92, rd: 0.7, matches: 4 },
};

export type MatchRow = { id: string; date: string; club: string; us: [string, string]; them: [string, string]; sets: SetScore[]; won: boolean; delta: number };

export const recent: MatchRow[] = [
  { id: 'm3', date: 'Tue 16 Dec', club: 'Padel Israel TAU', us: ['me', 'yoni'], them: ['amit', 'noa'], sets: [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 6, b: 3 }], won: true, delta: 0.08 },
  { id: 'm2', date: 'Fri 12 Dec', club: 'Ramat HaHayal', us: ['me', 'daniel'], them: ['tal', 'shira'], sets: [{ a: 6, b: 2 }, { a: 6, b: 4 }], won: true, delta: 0.05 },
  { id: 'm1', date: 'Tue 9 Dec', club: 'Padel Israel TAU', us: ['me', 'yoni'], them: ['amit', 'daniel'], sets: [{ a: 4, b: 6 }, { a: 5, b: 7 }], won: false, delta: -0.05 },
];

export const chart = [
  { level: 4.06 }, { level: 3.98, result: 'L' as const, date: '2 Dec' }, { level: 4.03, result: 'W' as const, date: '5 Dec' },
  { level: 3.99, result: 'L' as const, date: '9 Dec' }, { level: 4.04, result: 'W' as const, date: '12 Dec' }, { level: 4.12, result: 'W' as const, date: '16 Dec' },
];

export const pending = { id: 'p1', when: 'Yesterday 20:30', by: 'Noa R.', autoIn: '18 h', us: ['me', 'yoni'] as [string, string], them: ['noa', 'amit'] as [string, string], sets: [{ a: 3, b: 6 }, { a: 6, b: 4 }, { a: 7, b: 10, superTiebreak: true }] as SetScore[] };

export const crew = {
  name: 'Tuesday Night Crew', club: 'Padel Israel TAU', streakWeeks: 6, month: 'December', daysLeft: 13,
  thisWeek: { when: 'Thu 20:30', club: 'Padel Israel', bookedBy: 'Noa R.', inCount: 3 },
  ranking: [
    { id: 'amit', points: 142, matches: 9, move: 0 }, { id: 'noa', points: 128, matches: 8, move: 0 },
    { id: 'me', points: 123, matches: 7, move: 1 }, { id: 'daniel', points: 121, matches: 9, move: -1 },
    { id: 'tal', points: 96, matches: 6, move: 0 }, { id: 'yoni', points: 88, matches: 7, move: 0 }, { id: 'shira', points: 54, matches: 4, move: 0 },
  ],
};

export const teamNames = (ids: [string, string]) => ids.map((i) => (i === 'me' ? 'You' : players[i].name.split(' ')[0] + (players[i].name.includes(' ') ? ' ' + players[i].name.split(' ')[1][0] + '.' : ''))).join(' & ');
