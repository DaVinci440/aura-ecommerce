-- App-owned account records retain the existing password/JWT authentication
-- flow. Never expose the service-role key to browser code.
create table if not exists public.users (
  id text primary key default gen_random_uuid()::text,
  name varchar(120) not null,
  email varchar(255) not null unique,
  password_hash text not null,
  role text not null default 'customer'
    check (role in ('owner', 'admin', 'sales', 'customer', 'pending')),
  two_factor_enabled boolean not null default false,
  two_factor_secret text,
  status text not null default 'active'
    check (status in ('active', 'awaiting_approval', 'rejected')),
  created_at timestamptz not null default now()
);

create unique index if not exists users_one_owner_idx
  on public.users (role) where role = 'owner';
create index if not exists users_pending_accounts_idx
  on public.users (created_at desc) where role = 'pending' and status = 'awaiting_approval';

create table if not exists public.activities (
  id text primary key default gen_random_uuid()::text,
  "user" text not null,
  role text not null check (role in ('owner', 'admin', 'sales', 'customer')),
  action varchar(500) not null,
  timestamp timestamptz not null default now()
);
create index if not exists activities_timestamp_idx on public.activities (timestamp desc);
create index if not exists activities_role_timestamp_idx on public.activities (role, timestamp desc);

create table if not exists public.password_reset_tokens (
  token_hash text primary key,
  user_id text not null references public.users (id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists public.specs (
  id text primary key default gen_random_uuid()::text,
  title varchar(200) not null,
  url varchar(2000) not null,
  description varchar(1000),
  kind text not null default 'specification'
    check (kind in ('specification', 'wireframe', 'documentation')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by text not null
);
create index if not exists specs_updated_at_idx on public.specs (updated_at desc);

alter table public.users enable row level security;
alter table public.activities enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.specs enable row level security;

grant all on public.users, public.activities, public.password_reset_tokens, public.specs to service_role;
