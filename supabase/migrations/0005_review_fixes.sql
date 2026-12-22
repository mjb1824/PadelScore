-- Padel Score // IL · 0005: fixes from the 22 Dec review.
-- Run once in Supabase after 0004: SQL Editor → New query → paste → Run. Safe to run again.
--
-- 1. Correcting your team's score restarts the 24 h the other team has to answer. Before, a score changed at hour 23
--    counted an hour later without them seeing it.
-- 2. If the other team had already confirmed the old score, it's kept as their version in the dispute.
-- 3. Friendlies leave the crew ranking: they were adding the 1-point attendance bonus and counting towards the
--    3 matches needed to be ranked. src/lib/settle.ts (crewsForMatch) stops new ones; this removes the old ones.
-- 4. Crews are created only through create_crew, like every other write.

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
    -- New score, new 24 hours for the other team to answer it.
    update matches set created_at = now() where id = m;
    return 'corrected';
  end if;

  -- The entered score is the logger's team's version (also for disputes made before versions existed).
  insert into match_versions (match_id, team, sets, by_player)
  select m, logger_team, public.sets_of(m), (select created_by from matches where id = m)
  on conflict do nothing;
  -- If the other team already confirmed that score, it's their version too.
  if t = logger_team and st = 'pending' then
    insert into match_versions (match_id, team, sets, by_player)
    select m, mp.team, public.sets_of(m), mp.player_id from match_players mp
    where mp.match_id = m and mp.team <> t and mp.confirmed limit 1
    on conflict do nothing;
  end if;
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

-- create or replace keeps the grants from 0004; repeated here so this file stands on its own.
revoke all on function public.dispute_match(uuid, jsonb) from public, anon;
grant execute on function public.dispute_match(uuid, jsonb) to authenticated;

delete from public.ranking_points r using public.matches m where m.id = r.match_id and m.kind = 'friendly';

drop policy if exists "create crew" on public.crews;
revoke insert on public.crews from authenticated;
