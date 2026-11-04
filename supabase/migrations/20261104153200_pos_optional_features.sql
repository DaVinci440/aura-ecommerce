alter table public.products add column if not exists barcode text;
create unique index if not exists products_barcode_unique_idx
  on public.products (lower(barcode))
  where barcode is not null and btrim(barcode) <> '';

create table if not exists public.store_pos_settings (
  id text primary key check (id = 'store'),
  barcode_enabled boolean not null default false,
  cash_register_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.store_pos_settings enable row level security;
revoke all on table public.store_pos_settings from public, anon, authenticated;
grant all on table public.store_pos_settings to service_role;

insert into public.store_pos_settings(id) values ('store') on conflict(id) do nothing;
