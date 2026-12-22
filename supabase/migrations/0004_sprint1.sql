-- Padel Score // IL · 0004: sprint 1 (first real crew).
-- Run once in Supabase after 0001–0003: SQL Editor → New query → paste → Run. Safe to run again.
--
-- 1. Confirm links: every match gets a share code. /c/<code> in the app shows the match to anyone with the link,
--    lets a player confirm it, and lets a new person sign up and claim a guest spot ("that's me").
-- 2. Score disputes: when the teams' scores differ, each team's version is kept in match_versions and nothing counts
--    until they agree, or a crew admin picks one after 48 h (src/lib/dispute.ts). No default winner.
--
-- Matches still change only through these functions. Levels and ranking points are still written only by settle-match.

alter table public.matches add column if not exists share_code text unique
  default substr(md5(random()::text || clock_timestamp()::text), 1, 12);
update public.matches set share_code = substr(md5(random()::text || id::text || clock_timestamp()::text), 1, 12) where share_code is null;
alter table public.matches alter column share_code set not null;
alter table public.matches add column if not exists disputed_at timestamptz;

-- One row per team that has said what the score was. sets: [{a, b, stb}], a = team 1's games.
create table if not exists public.match_versions (
  match_id uuid references public.matches on delete cascade,
  team smallint not null check (team in (1, 2)),
  sets jsonb not null,
  by_player uuid references public.players,
  created_at timestamptz default now(),
  primary key (match_id, team)
);
alter table public.match_versions enable row level security;
drop policy if exists "versions for players" on public.match_versions;
create policy "versions for players" on public.match_versions for select to authenticated using (public.in_match(match_id));
grant select on public.match_versions to authenticated;
grant select on public.match_versions to service_role;

-- Sets in a fixed shape, so two versions can be compared with =. Shape checks only: the score rules live in
-- src/lib/score.ts, the app checks them before sending, and settle-match voids a match that breaks them.
create or replace function public.norm_sets(p jsonb) returns jsonb language plpgsql immutable set search_path = public as $$
declare out jsonb;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 2 and 3 then raise exception 'A match has 2 or 3 sets.'; end if;
  select jsonb_agg(jsonb_build_object('a', (e->>'a')::int, 'b', (e->>'b')::int, 'stb', coalesce((e->>'stb')::boolean, false)) order by i)
  into out from jsonb_array_elements(p) with ordinality as t(e, i);
  if exists (select 1 from jsonb_array_elements(out) e where (e->>'a')::int not between 0 and 99 or (e->>'b')::int not between 0 and 99) then
    raise exception 'Games must be between 0 and 99.';
  end if;
  return out;
end $$;

create or replace function public.sets_of(m uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('a', games_team1, 'b', games_team2, 'stb', coalesce(is_super_tiebreak, false)) order by set_no), '[]')
  from match_sets where match_id = m
$$;

create or replace function public.my_team(m uuid) returns smallint language sql stable security definer set search_path = public as $$
  select team from match_players where match_id = m and player_id = auth.uid()
$$;

-- The agreed score becomes the match's score, every player on the app counts as confirmed, and the match goes back to
-- pending so settle-match validates it the next time one of them opens Home.
create or replace function public.settle_score(m uuid, p_sets jsonb) returns void language plpgsql security definer set search_path = public as $$
declare s jsonb; n int := 0;
begin
  delete from match_sets where match_id = m;
  for s in select * from jsonb_array_elements(public.norm_sets(p_sets)) loop
    n := n + 1;
    insert into match_sets (match_id, set_no, games_team1, games_team2, is_super_tiebreak)
    values (m, n, (s->>'a')::int, (s->>'b')::int, (s->>'stb')::boolean);
  end loop;
  delete from match_versions where match_id = m;
  update match_players set confirmed = true where match_id = m and player_id is not null;
  update matches set status = 'pending', disputed_at = null where id = m;
end $$;

-- "Wrong score" with the right score, or a fix to your team's version during a dispute.
-- Same score as the other team's: the match is agreed. Your own team's entry still unanswered: it's simply corrected.
-- Otherwise the match is disputed and nothing counts until the teams agree.
create or replace function public.dispute_match(m uuid, p_sets jsonb) returns text language plpgsql security definer set search_path = public as $$
declare
  st text; logger_team smallint; t smallint; mine jsonb := public.norm_sets(p_sets); theirs jsonb;
begin
  t := public.my_team(m);
  if t is null then raise exception 'You weren''t in this match.'; end if;
  select x.status, mp.team into st, logger_team from matches x join match_players mp on mp.match_id = x.id and mp.player_id = x.created_by where x.id = m for update of x;
  if st not in ('pending', 'disputed') then raise exception 'This match is already settled.'; end if;

  -- Fixing your own team's entry before the other team has answered.
  if st = 'pending' and t = logger_team
     and not exists (select 1 from match_players where match_id = m and team <> t and confirmed) then
    perform public.settle_score(m, mine);
    update match_players set confirmed = (player_id = auth.uid()) where match_id = m and player_id is not null;
    return 'corrected';
  end if;

  -- The entered score is the logger's team's version (also for disputes made before versions existed).
  insert into match_versions (match_id, team, sets, by_player)
  select m, logger_team, public.sets_of(m), (select created_by from matches where id = m)
  on conflict do nothing;
  insert into match_versions (match_id, team, sets, by_player) values (m, t, mine, auth.uid())
  on conflict (match_id, team) do update set sets = excluded.sets, by_player = excluded.by_player, created_at = now();

  select sets into theirs from match_versions where match_id = m and team <> t;
  if theirs = mine then
    perform public.settle_score(m, mine);
    return 'agreed';
  end if;
  update matches set status = 'disputed', disputed_at = coalesce(disputed_at, now()) where id = m;
  return 'disputed';
end $$;

-- "Their score is right."
create or replace function public.agree_score(m uuid) returns void language plpgsql security definer set search_path = public as $$
declare t smallint; theirs jsonb;
begin
  t := public.my_team(m);
  if t is null then raise exception 'You weren''t in this match.'; end if;
  if (select status from matches where id = m for update) <> 'disputed' then raise exception 'This match isn''t disputed.'; end if;
  select sets into theirs from match_versions where match_id = m and team <> t;
  if theirs is null then raise exception 'The other team hasn''t given a score.'; end if;
  perform public.settle_score(m, theirs);
end $$;

-- Crews whose admins can decide a dispute: crews the match counts for (3 of the 4 players are members).
create or replace function public.match_admin_crews(m uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  select cm.crew_id from crew_members cm join match_players mp on mp.player_id = cm.player_id and mp.match_id = m
  group by cm.crew_id having count(*) >= 3
$$;

-- A crew admin picks the right score, 48 h after the dispute started (ADMIN_AFTER_HOURS in src/lib/dispute.ts).
create or replace function public.admin_pick_score(m uuid, p_team smallint) returns void language plpgsql security definer set search_path = public as $$
declare v jsonb; since timestamptz;
begin
  if not exists (select 1 from crew_members where player_id = auth.uid() and role in ('owner', 'admin')
                 and crew_id in (select public.match_admin_crews(m))) then
    raise exception 'Only an admin of the crew can pick the score.';
  end if;
  select disputed_at into since from matches where id = m and status = 'disputed' for update;
  if not found then raise exception 'This match isn''t disputed any more.'; end if;
  if since > now() - interval '48 hours' then raise exception 'The players have until 48 hours after the dispute to agree.'; end if;
  select sets into v from match_versions where match_id = m and team = p_team;
  if v is null then raise exception 'That team hasn''t given a score.'; end if;
  perform public.settle_score(m, v);
end $$;

-- Disputes in crews I run, with both versions, for the Crew screen.
create or replace function public.disputes_to_decide() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', x.id, 'played_at', x.played_at, 'club', x.club, 'disputed_at', x.disputed_at,
    'players', (select jsonb_agg(jsonb_build_object('slot', mp.slot, 'name', coalesce(p.display_name, mp.guest_name, 'Guest')) order by mp.slot)
                from match_players mp left join players p on p.id = mp.player_id where mp.match_id = x.id),
    'versions', (select jsonb_agg(jsonb_build_object('team', v.team, 'sets', v.sets) order by v.team) from match_versions v where v.match_id = x.id)
  ) order by x.disputed_at), '[]')
  from matches x
  where x.status = 'disputed' and auth.uid() is not null
    and exists (select 1 from crew_members a where a.player_id = auth.uid() and a.role in ('owner', 'admin')
                and a.crew_id in (select public.match_admin_crews(x.id)))
$$;

-- The match behind a confirm link. Works signed out, so a new person sees what they're confirming before signing up.
-- Shows the four names, who entered it and the score; my_slot is set when the caller is in the match.
create or replace function public.match_by_code(code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', x.id, 'status', x.status, 'played_at', x.played_at, 'club', x.club, 'kind', x.kind,
    'logged_by', (select split_part(display_name, ' ', 1) from players where id = x.created_by),
    'sets', public.sets_of(x.id),
    'my_slot', (select slot from match_players where match_id = x.id and player_id = auth.uid()),
    'players', (select jsonb_agg(jsonb_build_object('slot', mp.slot, 'guest', mp.player_id is null,
                  'name', coalesce(p.display_name, mp.guest_name, 'Guest')) order by mp.slot)
                from match_players mp left join players p on p.id = mp.player_id where mp.match_id = x.id))
  from matches x where x.share_code = lower(trim(code))
$$;

-- "That's me": a new player takes a guest's spot in a match that hasn't been counted yet, then confirms like anyone else.
create or replace function public.claim_guest(code text, p_slot smallint) returns uuid language plpgsql security definer set search_path = public as $$
declare m uuid; st text;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from players where id = auth.uid()) then raise exception 'Finish setting up your profile first.'; end if;
  select id, status into m, st from matches where share_code = lower(trim(code)) for update;
  if m is null then raise exception 'This link doesn''t match any game.'; end if;
  if st not in ('pending', 'disputed') then raise exception 'This match was already counted, so it can''t be claimed. Your next matches count in full.'; end if;
  if public.in_match(m) then return m; end if;
  update match_players set player_id = auth.uid(), guest_name = null, guest_phone = null, confirmed = false
  where match_id = m and slot = p_slot and player_id is null;
  if not found then raise exception 'That spot is already taken.'; end if;
  return m;
end $$;

-- The old one-argument "Wrong score" froze the match with no way out; it's replaced by the version above.
drop function if exists public.dispute_match(uuid);

revoke all on function public.norm_sets(jsonb), public.sets_of(uuid), public.my_team(uuid), public.settle_score(uuid, jsonb),
  public.match_admin_crews(uuid) from public, anon, authenticated;
revoke all on function public.dispute_match(uuid, jsonb), public.agree_score(uuid), public.admin_pick_score(uuid, smallint),
  public.disputes_to_decide(), public.claim_guest(text, smallint), public.match_by_code(text) from public, anon;
grant execute on function public.dispute_match(uuid, jsonb), public.agree_score(uuid), public.admin_pick_score(uuid, smallint),
  public.disputes_to_decide(), public.claim_guest(text, smallint), public.match_by_code(text) to authenticated;
-- The confirm link page is open before sign-in.
grant usage on schema public to anon;
grant execute on function public.match_by_code(text) to anon;
