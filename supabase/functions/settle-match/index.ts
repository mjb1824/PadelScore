// settle-match: validates matches whose confirmations are in (or whose 24 h have passed) and writes the
// level changes and crew ranking points. All the maths comes from src/lib; this file only reads and writes.
//
// Body: { match_id?: string }. With a match id, settles that match if it's ready; without one, settles every
// pending match of the signed-in player that is ready (this is how the 24 h rule runs: whenever a player opens Home).
//
// Deploy from the repo root: npx supabase functions deploy settle-match --use-api --no-verify-jwt --project-ref xxwpmjxsdbdhszzvpxpd
// (it checks the caller itself). Or bundle to one file with `npm run bundle:settle` and paste it into the dashboard editor.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { crewsForMatch, settleMatch, settleState, type SettleSlot, type SlotNo } from '../../../src/lib/settle.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const url = Deno.env.get('SUPABASE_URL')!;
// The project's secret key (new-style keys), or the legacy service_role key on older projects.
const secret = (() => {
  try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined; } catch { return undefined; }
})() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, secret, { auth: { persistSession: false } });

type Row = {
  id: string; played_at: string; created_at: string; kind: 'competitive' | 'friendly'; status: string;
  match_players: { slot: number; player_id: string | null; confirmed: boolean | null; players: { level: number; rd: number } | null }[];
  match_sets: { set_no: number; games_team1: number; games_team2: number; is_super_tiebreak: boolean }[];
};
const SELECT = 'id, played_at, created_at, kind, status, match_players(slot, player_id, confirmed, players(level, rd)), match_sets(set_no, games_team1, games_team2, is_super_tiebreak)';

async function settleOne(id: string): Promise<{ match_id: string; result: string }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await admin.from('matches').select(SELECT).eq('id', id).single<Row>();
    if (error || !data) return { match_id: id, result: 'not_found' };
    if (data.status !== 'pending') return { match_id: id, result: data.status };
    const slots: SettleSlot[] = data.match_players.map((p) => ({
      slot: p.slot as SlotNo, playerId: p.player_id, level: Number(p.players?.level ?? 0), rd: Number(p.players?.rd ?? 1), confirmed: !!p.confirmed,
    }));
    const input = {
      playedAt: data.played_at, createdAt: data.created_at, kind: data.kind, slots,
      sets: [...data.match_sets].sort((a, b) => a.set_no - b.set_no).map((s) => ({ a: s.games_team1, b: s.games_team2, superTiebreak: s.is_super_tiebreak })),
    };
    if (settleState(input, new Date()) === 'waiting') return { match_id: id, result: 'waiting' };
    const r = settleMatch(input);
    if (!r.ok) {
      await admin.from('matches').update({ status: 'void' }).eq('id', id).eq('status', 'pending');
      return { match_id: id, result: 'void' };
    }
    const ids = slots.map((s) => s.playerId);
    const { data: cm, error: e1 } = await admin.from('crew_members').select('crew_id, player_id').in('player_id', ids.filter(Boolean) as string[]);
    if (e1) throw e1; // never confirm a match without its ranking points
    const members: Record<string, string[]> = {};
    for (const row of cm ?? []) (members[row.crew_id] ??= []).push(row.player_id);
    const payload = {
      season: r.season, winner_team: r.winnerTeam, weight: r.weight, crews: crewsForMatch(ids, members, data.kind),
      players: r.players.map((p) => ({
        slot: p.slot, player_id: p.playerId, level_before: p.levelBefore, level_after: p.levelAfter, rd_before: p.rdBefore, rd_after: p.rdAfter, points: p.points,
      })),
    };
    const { data: applied, error: e2 } = await admin.rpc('apply_settlement', { m: id, r: payload });
    if (e2) { if (e2.code === '40001') continue; throw e2; }
    return { match_id: id, result: applied ? 'confirmed' : 'already_settled' };
  }
  return { match_id: id, result: 'busy' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return json({ error: 'Sign in first.' }, 401);
  const body = await req.json().catch(() => ({}));

  // Only matches the caller played in.
  let q = admin.from('match_players').select('match_id, matches!inner(status, played_at)').eq('player_id', u.user.id).eq('matches.status', 'pending');
  if (body.match_id) q = q.eq('match_id', body.match_id);
  const { data: mine, error } = await q;
  if (error) return json({ error: error.message }, 500);
  const ordered = [...(mine ?? [])].sort((a: any, b: any) => Date.parse(a.matches.played_at) - Date.parse(b.matches.played_at));
  // One match that fails stays pending and doesn't hold up the others.
  const settled: { match_id: string; result: string }[] = [];
  for (const m of ordered) {
    try {
      settled.push(await settleOne(m.match_id));
    } catch (e) {
      console.error('settle-match', m.match_id, e);
      settled.push({ match_id: m.match_id, result: 'error' });
    }
  }
  return json({ settled }, settled.some((s) => s.result === 'error') ? 500 : 200);
});
