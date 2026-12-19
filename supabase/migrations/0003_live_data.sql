-- Padel Score // IL · 0003: live data for Home, Enter score, Crew and Profile.
-- Run once in Supabase after 0001 and 0002: SQL Editor → New query → paste → Run. Safe to run again.
--
-- Matches are logged, confirmed and disputed only through the functions below, so nobody can mark
-- someone else as having confirmed. Levels and ranking points are written only by the settle-match
-- Edge Function (supabase/functions/settle-match), which uses the maths in src/lib through apply_settlement.

alter table public.matches add column if not exists winner_team smallint check (winner_team in (1, 2));
alter table public.matches add column if not exists weight numeric(2,1);
create index if not exists match_players_player on public.match_players (player_id);
create index if not exists ranking_points_season on public.ranking_points (crew_id, season);

-- Writes go through the functions below, not straight into the tables (no insert policy and no insert grant).
drop policy if exists "log a match" on public.matches;
drop policy if exists "add players to own match" on public.match_players;
drop policy if exists "add sets to own match" on public.match_sets;
drop policy if exists "join as self" on public.crew_members;
revoke insert on public.matches, public.match_players, public.match_sets, public.crew_members from authenticated;

-- Log a match. players: 4 × {slot, player_id} or {slot, guest_name, guest_phone}; sets: [{a, b, stb}].
-- The logger must be one of the four and counts as their team's confirmation.
create or replace function public.log_match(p_played_at timestamptz, p_club text, p_kind text, p_players jsonb, p_sets jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  m uuid;
  p jsonb;
  s jsonb;
  n int := 0;
  ids uuid[] := '{}';
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not exists (select 1 from players where id = auth.uid()) then raise exception 'Finish setting up your profile first.'; end if;
  if p_kind not in ('competitive', 'friendly') then raise exception 'Unknown match type.'; end if;
  if p_played_at > now() + interval '1 hour' then raise exception 'That match hasn''t been played yet.'; end if;
  if jsonb_array_length(p_players) <> 4 then raise exception 'A match has 4 players.'; end if;
  if jsonb_array_length(p_sets) not between 2 and 3 then raise exception 'A match has 2 or 3 sets.'; end if;

  for p in select * from jsonb_array_elements(p_players) loop
    if (p->>'slot')::int not between 1 and 4 then raise exception 'Bad player slot.'; end if;
    if p->>'player_id' is not null then
      if not exists (select 1 from players where id = (p->>'player_id')::uuid) then raise exception 'Unknown player.'; end if;
      ids := ids || (p->>'player_id')::uuid;
    elsif coalesce(trim(p->>'guest_name'), '') = '' then
      raise exception 'Give a name for each player who isn''t on the app.';
    end if;
  end loop;
  if (select count(distinct x) from unnest(ids) x) <> cardinality(ids) then raise exception 'A player can only be in the match once.'; end if;
  if not auth.uid() = any(ids) then raise exception 'You can only enter a match you played in.'; end if;
  if (select count(distinct (e->>'slot')::int) from jsonb_array_elements(p_players) e) <> 4 then raise exception 'Bad player slots.'; end if;
  for n in 1..2 loop
    if not exists (select 1 from jsonb_array_elements(p_players) e
                   where e->>'player_id' is not null and ((e->>'slot')::int <= 2) = (n = 1)) then
      raise exception 'Each team needs at least one player on the app, so someone can confirm.';
    end if;
  end loop;

  insert into matches (club, played_at, kind, created_by) values (nullif(trim(p_club), ''), p_played_at, p_kind, auth.uid()) returning id into m;
  for p in select * from jsonb_array_elements(p_players) loop
    insert into match_players (match_id, slot, player_id, guest_name, guest_phone, confirmed)
    values (m, (p->>'slot')::int, (p->>'player_id')::uuid,
            case when p->>'player_id' is null then trim(p->>'guest_name') end,
            case when p->>'player_id' is null then nullif(trim(p->>'guest_phone'), '') end,
            coalesce((p->>'player_id')::uuid = auth.uid(), false));
  end loop;
  n := 0;
  for s in select * from jsonb_array_elements(p_sets) loop
    n := n + 1;
    insert into match_sets (match_id, set_no, games_team1, games_team2, is_super_tiebreak)
    values (m, n, (s->>'a')::int, (s->>'b')::int, coalesce((s->>'stb')::boolean, false));
  end loop;
  return m;
end $$;

-- Confirm a pending match you played in. Guests can't confirm, since they aren't signed in.
create or replace function public.confirm_match(m uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update match_players mp set confirmed = true
  from matches x
  where mp.match_id = m and mp.player_id = auth.uid() and x.id = m and x.status = 'pending';
  if not found then raise exception 'This match can''t be confirmed.'; end if;
end $$;

-- "Wrong score": holds the match out of levels and rankings. The full dispute flow (proposals, 3 of 4) comes later.
create or replace function public.dispute_match(m uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.in_match(m) then raise exception 'You weren''t in this match.'; end if;
  update matches set status = 'disputed' where id = m and status = 'pending';
  if not found then raise exception 'Only a match waiting for confirmation can be disputed here.'; end if;
end $$;

-- Crews: create one (you become its owner) or join with its invite code.
create or replace function public.create_crew(p_name text, p_club text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Give the crew a name.'; end if;
  insert into crews (name, club, created_by) values (trim(p_name), nullif(trim(p_club), ''), auth.uid()) returning id into c;
  insert into crew_members (crew_id, player_id, role) values (c, auth.uid(), 'owner');
  return c;
end $$;

create or replace function public.join_crew(code text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select id into c from crews where invite_code = lower(trim(code));
  if c is null then raise exception 'No crew has that code.'; end if;
  insert into crew_members (crew_id, player_id) values (c, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- Another player's profile: level history of their validated matches (no opponents or scores) and counts.
create or replace function public.player_history(p uuid, n int default 10)
returns table (match_id uuid, played_at timestamptz, won boolean, level_before numeric, level_after numeric)
language sql stable security definer set search_path = public as $$
  select m.id, m.played_at, mp.team = m.winner_team, mp.level_before, mp.level_after
  from match_players mp join matches m on m.id = mp.match_id
  where mp.player_id = p and m.status = 'confirmed' and auth.uid() is not null
    and (auth.uid() = p
         or (select privacy from players where id = p) = 'public'
         or exists (select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id where a.player_id = p and b.player_id = auth.uid()))
  order by m.played_at desc limit least(n, 50)
$$;

create or replace function public.player_counts(p uuid)
returns table (crews int, followers int, following int)
language sql stable security definer set search_path = public as $$
  select (select count(*)::int from crew_members where player_id = p),
         (select count(*)::int from follows where followee = p),
         (select count(*)::int from follows where follower = p)
  where auth.uid() is not null
$$;

-- Written only by the settle-match Edge Function (service role), in one transaction.
-- r: {season, winner_team, weight, crews: [uuid], players: [{slot, player_id, level_before, level_after, rd_before, rd_after, points}]}
create or replace function public.apply_settlement(m uuid, r jsonb) returns boolean language plpgsql security definer set search_path = public as $$
declare p jsonb; c text;
begin
  update matches set status = 'confirmed', confirmed_at = now(), winner_team = (r->>'winner_team')::int, weight = (r->>'weight')::numeric
  where id = m and status = 'pending';
  if not found then return false; end if;
  for p in select * from jsonb_array_elements(r->'players') loop
    if p->>'player_id' is null then continue; end if;
    -- Levels were read before this transaction; stop if one moved meanwhile, and the function recomputes.
    if (select level from players where id = (p->>'player_id')::uuid) <> (p->>'level_before')::numeric then
      raise exception 'level moved' using errcode = '40001';
    end if;
    update match_players set level_before = (p->>'level_before')::numeric, level_after = (p->>'level_after')::numeric,
      rd_before = (p->>'rd_before')::numeric, rd_after = (p->>'rd_after')::numeric
    where match_id = m and slot = (p->>'slot')::int;
    update players set level = (p->>'level_after')::numeric, rd = (p->>'rd_after')::numeric,
      matches_count = matches_count + 1, last_match_at = greatest(coalesce(last_match_at, '-infinity'), (select played_at from matches where id = m))
    where id = (p->>'player_id')::uuid;
    for c in select * from jsonb_array_elements_text(r->'crews') loop
      if exists (select 1 from crew_members where crew_id = c::uuid and player_id = (p->>'player_id')::uuid) then
        insert into ranking_points (crew_id, season, player_id, match_id, points)
        values (c::uuid, r->>'season', (p->>'player_id')::uuid, m, (p->>'points')::numeric)
        on conflict do nothing;
      end if;
    end loop;
  end loop;
  return true;
end $$;

revoke all on function public.apply_settlement(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_settlement(uuid, jsonb) to service_role;
revoke all on function public.log_match(timestamptz, text, text, jsonb, jsonb) from public, anon;
revoke all on function public.confirm_match(uuid) from public, anon;
revoke all on function public.dispute_match(uuid) from public, anon;
revoke all on function public.create_crew(text, text) from public, anon;
revoke all on function public.join_crew(text) from public, anon;
revoke all on function public.player_history(uuid, int) from public, anon;
revoke all on function public.player_counts(uuid) from public, anon;
grant execute on function public.log_match(timestamptz, text, text, jsonb, jsonb), public.confirm_match(uuid), public.dispute_match(uuid),
  public.create_crew(text, text), public.join_crew(text), public.player_history(uuid, int), public.player_counts(uuid) to authenticated;

-- The settle-match Edge Function (service role) reads matches and crews and voids a match with an impossible score.
-- service_role skips row level security but still needs table grants on new Supabase projects.
grant usage on schema public to service_role;
grant select on public.players, public.matches, public.match_players, public.match_sets, public.crew_members to service_role;
grant update (status) on public.matches to service_role;
