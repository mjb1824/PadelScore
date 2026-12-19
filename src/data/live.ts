// Reads and writes against Supabase. Shapes come back as the screen models in ./models.
import { crewRanking } from '@/lib/points';
import { hoursToAuto, settleMatch, SettleSlot, SlotNo } from '@/lib/settle';
import { SetScore } from '@/lib/score';
import { supabase } from '@/lib/supabase';
import { ChartPoint, CrewView, dateLabel, initialsOf, MatchView, monthInfo, Person, Profile, RankRow, shortName } from './models';

type PlayerRow = { id: string; display_name: string; level: number; rd: number; matches_count: number; hand: 'right' | 'left' | null; side: 'right' | 'left' | 'both' | null; created_at: string };
type MPRow = { slot: number; player_id: string | null; guest_name: string | null; confirmed: boolean | null; level_before: number | null; level_after: number | null; players: { display_name: string; level: number; rd: number } | null };
type MatchRow = {
  id: string; played_at: string; created_at: string; club: string | null; kind: 'competitive' | 'friendly'; status: MatchView['status'];
  created_by: string; winner_team: number | null; weight: number | null;
  match_players: MPRow[];
  match_sets: { set_no: number; games_team1: number; games_team2: number; is_super_tiebreak: boolean }[];
};
const MATCH = 'id, played_at, created_at, club, kind, status, created_by, winner_team, weight, match_players(slot, player_id, guest_name, confirmed, level_before, level_after, players(display_name, level, rd)), match_sets(set_no, games_team1, games_team2, is_super_tiebreak)';

const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message); };

export async function myId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Signed out');
  return data.session.user.id;
}

const person = (mp: MPRow): Person => {
  const name = mp.players?.display_name ?? mp.guest_name ?? 'Guest';
  return { id: mp.player_id, name, short: shortName(name), initials: initialsOf(name), level: mp.players ? Number(mp.players.level) : null, rd: mp.players ? Number(mp.players.rd) : undefined, guest: !mp.player_id, levelBefore: mp.level_before != null ? Number(mp.level_before) : null };
};

function toView(m: MatchRow, me: string, now = new Date()): MatchView {
  const slots = [...m.match_players].sort((a, b) => a.slot - b.slot);
  const mine = slots.find((s) => s.player_id === me);
  const myTeam = mine && mine.slot <= 2 ? 1 : 2;
  const t1 = slots.filter((s) => s.slot <= 2), t2 = slots.filter((s) => s.slot > 2);
  const [us, them] = myTeam === 1 ? [t1, t2] : [t2, t1];
  const sets: SetScore[] = [...m.match_sets].sort((a, b) => a.set_no - b.set_no).map((s) => ({
    a: myTeam === 1 ? s.games_team1 : s.games_team2, b: myTeam === 1 ? s.games_team2 : s.games_team1, superTiebreak: s.is_super_tiebreak,
  }));
  const setsWon = sets.filter((s) => s.a > s.b).length;
  const logger = slots.find((s) => s.player_id === m.created_by);
  const myTeamConfirmed = us.some((s) => s.confirmed);

  let preview: MatchView['preview'] = null;
  if (m.status === 'pending' && mine) {
    const r = settleMatch({
      playedAt: m.played_at, createdAt: m.created_at, kind: m.kind,
      slots: slots.map((s): SettleSlot => ({ slot: s.slot as SlotNo, playerId: s.player_id, level: Number(s.players?.level ?? 0), rd: Number(s.players?.rd ?? 1), confirmed: !!s.confirmed })),
      sets: [...m.match_sets].sort((a, b) => a.set_no - b.set_no).map((s) => ({ a: s.games_team1, b: s.games_team2, superTiebreak: s.is_super_tiebreak })),
    });
    if (r.ok) { const p = r.players.find((x) => x.playerId === me)!; preview = { before: p.levelBefore, after: p.levelAfter }; }
  }
  return {
    id: m.id, playedAt: m.played_at, dateLabel: dateLabel(m.played_at, now), club: m.club ?? '', kind: m.kind, status: m.status,
    us: [person(us[0]!), person(us[1]!)], them: [person(them[0]!), person(them[1]!)], sets,
    won: m.winner_team ? m.winner_team === myTeam : setsWon >= 2,
    byName: logger?.player_id === me ? 'you' : shortName(logger?.players?.display_name ?? 'someone'),
    waitingForMe: m.status === 'pending' && !myTeamConfirmed,
    autoInHours: m.status === 'pending' ? hoursToAuto({ playedAt: m.played_at, createdAt: m.created_at }, now) : null,
    levelBefore: mine?.level_before != null ? Number(mine.level_before) : null,
    levelAfter: mine?.level_after != null ? Number(mine.level_after) : null,
    preview, weight: m.weight,
  };
}

/** Validates any of my matches that are ready (both teams confirmed, or 24 h passed). Quiet if the server function is missing. */
export async function settleMine(matchId?: string) {
  const { error } = await supabase.functions.invoke('settle-match', { body: matchId ? { match_id: matchId } : {} });
  if (error) console.warn('settle-match:', error.message);
}

export async function loadProfile(id: string): Promise<Profile | null> {
  const me = await myId();
  const [{ data: p, error }, counts, follow, shared] = await Promise.all([
    supabase.from('players').select('id, display_name, level, rd, matches_count, hand, side, created_at').eq('id', id).maybeSingle<PlayerRow>(),
    supabase.rpc('player_counts', { p: id }).single<{ crews: number; followers: number; following: number }>(),
    id === me ? Promise.resolve({ data: null }) : supabase.from('follows').select('followee').eq('follower', me).eq('followee', id).maybeSingle(),
    id === me ? Promise.resolve({ data: null }) : supabase.from('crew_members').select('crews(name)').eq('player_id', id).limit(1),
  ]);
  fail(error);
  if (!p) return null;
  const sharedRow = (shared.data as { crews: { name: string } | null }[] | null)?.[0];
  return {
    id: p.id, name: p.display_name, initials: initialsOf(p.display_name), level: Number(p.level), rd: Number(p.rd), matches: p.matches_count ?? 0,
    hand: p.hand, side: p.side,
    since: new Date(p.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
    followers: counts.data?.followers ?? 0, following: counts.data?.following ?? 0, crews: counts.data?.crews ?? 0,
    sharedCrew: sharedRow?.crews?.name ?? null, iFollow: !!follow.data,
  };
}

/** Level after each of the last n validated matches, oldest first, starting from the level before them. */
export async function loadChart(id: string, n = 5): Promise<ChartPoint[]> {
  const { data, error } = await supabase.rpc('player_history', { p: id, n });
  fail(error);
  const rows = ([...(data ?? [])] as { played_at: string; won: boolean; level_before: number; level_after: number }[]).reverse();
  if (!rows.length) return [];
  return [
    { level: Number(rows[0]!.level_before) },
    ...rows.map((r) => ({ level: Number(r.level_after), result: (r.won ? 'W' : 'L') as 'W' | 'L', date: new Date(r.played_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) })),
  ];
}

export async function loadMyMatches(limit = 10): Promise<{ pending: MatchView[]; recent: MatchView[] }> {
  const me = await myId();
  const { data: ids, error: e1 } = await supabase.from('match_players').select('match_id').eq('player_id', me);
  fail(e1);
  if (!ids?.length) return { pending: [], recent: [] };
  const { data, error } = await supabase.from('matches').select(MATCH).in('id', ids.map((r) => r.match_id))
    .in('status', ['pending', 'confirmed', 'disputed']).order('played_at', { ascending: false }).limit(50);
  fail(error);
  const views = (data as unknown as MatchRow[]).map((m) => toView(m, me));
  return {
    pending: views.filter((v) => v.status === 'pending' || v.status === 'disputed'),
    recent: views.filter((v) => v.status === 'confirmed').slice(0, limit),
  };
}

export async function loadMatch(id: string): Promise<MatchView | null> {
  const me = await myId();
  const { data, error } = await supabase.from('matches').select(MATCH).eq('id', id).maybeSingle();
  fail(error);
  return data ? toView(data as unknown as MatchRow, me) : null;
}

export async function confirmMatch(id: string) {
  fail((await supabase.rpc('confirm_match', { m: id })).error);
  await settleMine(id);
}
export async function disputeMatch(id: string) {
  fail((await supabase.rpc('dispute_match', { m: id })).error);
}
export async function saveBalance(matchId: string, answer: 'too_easy' | 'balanced' | 'too_hard') {
  const me = await myId();
  fail((await supabase.from('balance_checks').upsert({ match_id: matchId, player_id: me, answer })).error);
}

export type Pick = { id: string; name: string; level: number; rd: number } | { guestName: string; guestPhone?: string };
export async function logMatch(opts: { playedAt: Date; club: string; friendly: boolean; players: [Pick, Pick, Pick, Pick]; sets: SetScore[] }): Promise<string> {
  const { data, error } = await supabase.rpc('log_match', {
    p_played_at: opts.playedAt.toISOString(), p_club: opts.club, p_kind: opts.friendly ? 'friendly' : 'competitive',
    p_players: opts.players.map((p, i) => ('id' in p ? { slot: i + 1, player_id: p.id } : { slot: i + 1, guest_name: p.guestName, guest_phone: p.guestPhone ?? null })),
    p_sets: opts.sets.map((s) => ({ a: s.a, b: s.b, stb: !!s.superTiebreak })),
  });
  fail(error);
  return data as string;
}

/** The four from my last match, me first, my partner second. */
export async function lastFour(): Promise<{ players: Pick[]; club: string } | null> {
  const me = await myId();
  const { pending, recent } = await loadMyMatches(1);
  const last = [...pending, ...recent].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt))[0];
  if (!last) return null;
  const pick = (p: Person): Pick => (p.id ? { id: p.id, name: p.name, level: p.level ?? 0, rd: p.rd ?? 1 } : { guestName: p.name });
  const us = last.us[0].id === me ? last.us : ([last.us[1], last.us[0]] as const);
  return { players: [pick(us[0]), pick(us[1]), pick(last.them[0]), pick(last.them[1])], club: last.club };
}

export async function searchPlayers(q: string): Promise<{ id: string; name: string; level: number; rd: number }[]> {
  const me = await myId();
  let query = supabase.from('players').select('id, display_name, level, rd').neq('id', me).order('display_name').limit(20);
  if (q.trim()) query = query.ilike('display_name', `%${q.trim().replace(/[%_]/g, '')}%`);
  const { data, error } = await query;
  fail(error);
  return (data ?? []).map((p) => ({ id: p.id, name: p.display_name, level: Number(p.level), rd: Number(p.rd) }));
}

export async function loadMe(): Promise<{ id: string; name: string; level: number; rd: number }> {
  const me = await myId();
  const { data, error } = await supabase.from('players').select('id, display_name, level, rd').eq('id', me).single();
  fail(error);
  if (!data) throw new Error('Finish setting up your profile first.');
  return { id: data.id, name: data.display_name, level: Number(data.level), rd: Number(data.rd) };
}

export async function loadCrews(): Promise<CrewView[]> {
  const me = await myId();
  const { data: mine, error } = await supabase.from('crew_members').select('crew_id, crews(id, name, club, invite_code)').eq('player_id', me);
  fail(error);
  const { month, daysLeft, season } = monthInfo();
  const out: CrewView[] = [];
  for (const row of (mine ?? []) as unknown as { crew_id: string; crews: { id: string; name: string; club: string | null; invite_code: string } }[]) {
    const [{ data: members }, { data: pts }] = await Promise.all([
      supabase.from('crew_members').select('player_id, players(display_name, level)').eq('crew_id', row.crew_id),
      supabase.from('ranking_points').select('player_id, points').eq('crew_id', row.crew_id).eq('season', season),
    ]);
    const ms = (members ?? []) as unknown as { player_id: string; players: { display_name: string; level: number } }[];
    const { ranked, notYet: waiting } = crewRanking((pts ?? []).map((p) => ({ playerId: p.player_id, points: Number(p.points) })), ms.map((m) => m.player_id));
    const rows = (list: typeof ranked): RankRow[] => list.flatMap((r) => {
        const m = ms.find((x) => x.player_id === r.playerId);
        return m ? [{ id: r.playerId, name: m.players.display_name, initials: initialsOf(m.players.display_name), level: Number(m.players.level), points: r.score, matches: r.matches }] : [];
      });
    out.push({ id: row.crews.id, name: row.crews.name, club: row.crews.club, inviteCode: row.crews.invite_code, month, daysLeft, members: ms.length, ranking: rows(ranked), notYet: rows(waiting) });
  }
  return out;
}

export async function createCrew(name: string, club: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_crew', { p_name: name, p_club: club });
  fail(error);
  return data as string;
}
export async function joinCrew(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_crew', { code });
  fail(error);
  return data as string;
}
export async function setFollow(id: string, on: boolean) {
  const me = await myId();
  if (on) fail((await supabase.from('follows').insert({ follower: me, followee: id })).error);
  else fail((await supabase.from('follows').delete().eq('follower', me).eq('followee', id)).error);
}

/** My ranking points from one match, per crew it counted for, and where that leaves me. */
export async function myMatchPoints(matchId: string): Promise<{ crew: string; points: number; rank: number }[]> {
  const me = await myId();
  const { data, error } = await supabase.from('ranking_points').select('crew_id, points').eq('match_id', matchId).eq('player_id', me);
  fail(error);
  if (!data?.length) return [];
  const crews = await loadCrews();
  return data.flatMap((r) => {
    const c = crews.find((x) => x.id === r.crew_id);
    return c ? [{ crew: c.name, points: Number(r.points), rank: c.ranking.findIndex((x) => x.id === me) + 1 }] : [];
  });
}
