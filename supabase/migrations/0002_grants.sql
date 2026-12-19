grant usage on schema public to authenticated;
grant select, insert on public.players to authenticated;
grant update (display_name, avatar_url, locale, hand, side, privacy, birth_date) on public.players to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert on public.crews, public.crew_members to authenticated;
grant select, insert on public.matches, public.match_players, public.match_sets to authenticated;
grant select on public.ranking_points to authenticated;
grant select, insert, update, delete on public.balance_checks to authenticated;
grant execute on function public.in_match(uuid), public.in_crew(uuid) to authenticated;
