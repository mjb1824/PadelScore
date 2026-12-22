-- Padel Score // IL · 0006: join a crew from a link.
-- Run once in Supabase after 0005: SQL Editor → New query → paste → Run. Safe to run again.
--
-- /j/<invite code> in the app shows which crew the link is for, before sign-in too. Only the crew's name, club and
-- size: no player names. Joining still goes through join_crew, which needs an account.

create or replace function public.crew_by_code(code text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'club', c.club,
    'members', (select count(*) from crew_members where crew_id = c.id),
    'joined', exists (select 1 from crew_members where crew_id = c.id and player_id = auth.uid()))
  from crews c where c.invite_code = lower(trim(code))
$$;

revoke all on function public.crew_by_code(text) from public;
-- The link opens before sign-in.
grant execute on function public.crew_by_code(text) to anon, authenticated;
