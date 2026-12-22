// What the screens show, the same whether it comes from Supabase or from the sample data.
import { SetScore } from '@/lib/score';

export type Person = {
  id: string | null; // null for a guest
  name: string;
  short: string; // "Yoni L."
  initials: string;
  level: number | null;
  rd?: number;
  guest?: boolean;
  levelBefore?: number | null; // in a validated match
};

export type Profile = {
  id: string;
  name: string;
  initials: string;
  level: number;
  rd: number;
  matches: number;
  hand?: 'right' | 'left' | null;
  side?: 'right' | 'left' | 'both' | null;
  since?: string;
  followers: number;
  following: number;
  crews: number;
  sharedCrew?: string | null;
  iFollow?: boolean;
};

export type ChartPoint = { level: number; result?: 'W' | 'L'; date?: string };

export type MatchView = {
  id: string;
  playedAt: string;
  dateLabel: string;
  club: string;
  kind: 'competitive' | 'friendly';
  status: 'pending' | 'confirmed' | 'disputed' | 'void';
  us: [Person, Person];
  them: [Person, Person];
  sets: SetScore[]; // a = your team
  won: boolean;
  byName: string; // who logged it
  waitingForMe: boolean; // pending, and my confirmation is needed
  /** Pending, entered by my team and not yet confirmed by the other: we can still fix a typo. */
  canCorrect?: boolean;
  /** Pending, but confirmed by both teams or past 24 h: settle-match will count it. */
  readyToSettle?: boolean;
  autoInHours: number | null;
  levelBefore?: number | null;
  levelAfter?: number | null;
  /** Pending only: my level once confirmed, from the current levels. */
  preview?: { before: number; after: number } | null;
  weight?: number | null;
  myTeam?: 1 | 2;
  shareCode?: string;
  disputedAt?: string | null;
  /** Disputed only: each team's score, read from my side. */
  versions?: { mine: SetScore[] | null; theirs: SetScore[] | null; theirName: string } | null;
};

export type RankRow = { id: string; name: string; initials: string; level: number; points: number; matches: number; move?: number };

export type CrewView = {
  id: string;
  name: string;
  club: string | null;
  inviteCode: string;
  month: string;
  daysLeft: number;
  members: number;
  ranking: RankRow[]; // 3+ matches this month
  notYet: RankRow[]; // fewer than 3
};

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export const shortName = (name: string) => {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]!.toUpperCase()}.` : first ?? name;
};

export const teamLabel = (t: [Person, Person], meId?: string | null) =>
  t.map((p) => (meId && p.id === meId ? 'You' : p.short)).join(' & ');

export function dateLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString('en-GB', { timeZone: 'Asia/Jerusalem' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
  if (day(d) === day(now)) return `Today ${time}`;
  if (day(d) === day(new Date(now.getTime() - 86400000))) return `Yesterday ${time}`;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' });
}

/** Month name and days left in the ranking month, Israel time. */
export function monthInfo(now = new Date()) {
  const month = now.toLocaleDateString('en-GB', { month: 'long', timeZone: 'Asia/Jerusalem' });
  const y = +now.toLocaleDateString('en-GB', { year: 'numeric', timeZone: 'Asia/Jerusalem' });
  const m = +now.toLocaleDateString('en-GB', { month: 'numeric', timeZone: 'Asia/Jerusalem' });
  const d = +now.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'Asia/Jerusalem' });
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { month, daysLeft: last - d, season: `${y}-${String(m).padStart(2, '0')}` };
}
