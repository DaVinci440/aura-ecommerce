create table if not exists public.register_sessions (
  id uuid primary key default gen_random_uuid(),
  register_name text not null default 'Main register',
  opened_by uuid not null references auth.users(id),
  opened_at timestamptz not null default now(),
  opening_cash numeric(12,2) not null check (opening_cash >= 0),
  closed_by uuid references auth.users(id),
  closed_at timestamptz,
  closing_cash numeric(12,2) check (closing_cash is null or closing_cash >= 0),
  expected_cash numeric(12,2),
  cash_variance numeric(12,2),
  check ((closed_at is null and closed_by is null and closing_cash is null)
      or (closed_at is not null and closed_by is not null and closing_cash is not null))
);

create unique index if not exists register_sessions_one_open_idx
  on public.register_sessions (register_name)
  where closed_at is null;
create index if not exists register_sessions_opened_at_idx
  on public.register_sessions (opened_at desc);

alter table public.register_sessions enable row level security;
revoke all on table public.register_sessions from public, anon, authenticated;
grant all on table public.register_sessions to service_role;
