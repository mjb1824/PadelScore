-- Padel Score // IL · 0007: remember who has had the welcome email, so nobody gets it twice.
-- Run once in Supabase after 0006: SQL Editor → New query → paste → Run. Safe to run again.
--
-- Only the welcome-email server function uses this table. Players can't read or write it: row level security is on
-- with no policies, and only service_role gets grants.

create table if not exists public.welcome_emails (
  user_id uuid primary key references auth.users on delete cascade,
  sent_at timestamptz not null default now()
);

alter table public.welcome_emails enable row level security;
revoke all on public.welcome_emails from anon, authenticated;
grant select, insert, delete on public.welcome_emails to service_role;
