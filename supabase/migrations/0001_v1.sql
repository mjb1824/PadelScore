-- Padel Score // IL · v1 schema (Home, scores, levels, crews + monthly ranking, profiles).
-- Run once in Supabase: SQL Editor → New query → paste → Run.

create table if not exists public.players (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  avatar_url text,
  locale text default 'he',
  hand text check (hand in ('right','left')),
  side text check (side in ('right','left','both')),
  privacy text default 'public' check (privacy in ('public','crew')),
  birth_date date,
  late_dropouts int default 0,
  level numeric(4,2) not null default 3.00 check (level between 0.5 and 7.0),
  rd numeric(4,2) not null default 1.00 check (rd between 0.2 and 1.0),
  matches_count int default 0,
  last_match_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.follows (
  follower uuid references public.players on delete cascade,
  followee uuid references public.players on delete cascade,
  created_at timestamptz default now(),
  primary key (follower, followee)
);

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  photo_url text,
  club text,
  invite_code text unique not null default substr(md5(random()::text), 1, 8),
  created_by uuid references public.players,
  created_at timestamptz default now()
);

create table if not exists public.crew_members (
  crew_id uuid references public.crews on delete cascade,
  player_id uuid references public.players on delete cascade,
  role text default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz default now(),
  primary key (crew_id, player_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  club text,
  played_at timestamptz not null default now(),
  kind text not null default 'competitive' check (kind in ('competitive','friendly')),
  status text not null default 'pending' check (status in ('pending','confirmed','disputed','void')),
  created_by uuid references public.players,
  created_at timestamptz default now(),
  confirmed_at timestamptz
);

create table if not exists public.match_players (
  match_id uuid references public.matches on delete cascade,
  slot smallint not null check (slot between 1 and 4),   -- 1-2 team 1, 3-4 team 2
  player_id uuid references public.players,             -- null for a guest
  guest_name text, guest_phone text,
  team smallint generated always as (case when slot <= 2 then 1 else 2 end) stored,
  confirmed boolean default false,
  level_before numeric(4,2), level_after numeric(4,2),
  rd_before numeric(4,2), rd_after numeric(4,2),
  primary key (match_id, slot)
);

create table if not exists public.match_sets (
  match_id uuid references public.matches on delete cascade,
  set_no smallint not null,
  games_team1 smallint not null, games_team2 smallint not null,
  is_super_tiebreak boolean default false,
  primary key (match_id, set_no)
);

create table if not exists public.ranking_points (
  crew_id uuid references public.crews on delete cascade,
  season text not null,                                 -- '2027-01'
  player_id uuid references public.players on delete cascade,
  match_id uuid references public.matches on delete cascade,
  points numeric(5,1) not null,
  primary key (crew_id, player_id, match_id)
);

create table if not exists public.balance_checks (
  match_id uuid references public.matches on delete cascade,
  player_id uuid references public.players on delete cascade,
  answer text not null check (answer in ('too_easy','balanced','too_hard')),
  created_at timestamptz default now(),
  primary key (match_id, player_id)
);

-- Row level security: signed-in players read what the app shows; writes only for yourself.
alter table public.players enable row level security;
alter table public.follows enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.match_sets enable row level security;
alter table public.ranking_points enable row level security;
alter table public.balance_checks enable row level security;

create or replace function public.in_match(m uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from match_players where match_id = m and player_id = auth.uid()) $$;
create or replace function public.in_crew(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from crew_members where crew_id = c and player_id = auth.uid()) $$;

create policy "players readable" on public.players for select to authenticated using (true);
create policy "own player insert" on public.players for insert to authenticated with check (id = auth.uid() and level <= 5 and rd = 1.0 and matches_count = 0);
-- Level, rd and match counts change only through server functions, never from the app.
create policy "own player update" on public.players for update to authenticated using (id = auth.uid())
  with check (id = auth.uid());
revoke update (level, rd, matches_count, last_match_at, late_dropouts) on public.players from authenticated;

create policy "follows readable" on public.follows for select to authenticated using (true);
create policy "follow as self" on public.follows for insert to authenticated with check (follower = auth.uid());
create policy "unfollow as self" on public.follows for delete to authenticated using (follower = auth.uid());

create policy "crews for members" on public.crews for select to authenticated using (public.in_crew(id) or created_by = auth.uid());
create policy "create crew" on public.crews for insert to authenticated with check (created_by = auth.uid());
create policy "members see members" on public.crew_members for select to authenticated using (public.in_crew(crew_id));
create policy "join as self" on public.crew_members for insert to authenticated with check (player_id = auth.uid());

create policy "matches for players" on public.matches for select to authenticated using (public.in_match(id) or created_by = auth.uid());
create policy "log a match" on public.matches for insert to authenticated with check (created_by = auth.uid());
create policy "match players visible" on public.match_players for select to authenticated using (public.in_match(match_id));
create policy "add players to own match" on public.match_players for insert to authenticated
  with check (exists (select 1 from public.matches m where m.id = match_id and m.created_by = auth.uid()));
create policy "sets visible" on public.match_sets for select to authenticated using (public.in_match(match_id));
create policy "add sets to own match" on public.match_sets for insert to authenticated
  with check (exists (select 1 from public.matches m where m.id = match_id and m.created_by = auth.uid()));

create policy "ranking for crew" on public.ranking_points for select to authenticated using (public.in_crew(crew_id));
create policy "own balance check" on public.balance_checks for all to authenticated using (player_id = auth.uid()) with check (player_id = auth.uid());
