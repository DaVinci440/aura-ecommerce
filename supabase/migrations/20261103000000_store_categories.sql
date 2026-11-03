create table if not exists public.store_categories (
  slug text primary key check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create unique index if not exists store_categories_name_lower_idx
  on public.store_categories (lower(name));

alter table public.store_categories enable row level security;
revoke all on table public.store_categories from public, anon, authenticated;
grant all on table public.store_categories to service_role;

insert into public.store_categories (slug, name)
values
  ('dresses', 'Dresses'),
  ('tops', 'Tops'),
  ('bottoms', 'Bottoms'),
  ('outerwear', 'Outerwear'),
  ('accessories', 'Accessories')
on conflict (slug) do nothing;

insert into public.store_categories (slug, name)
select distinct
  trim(both '-' from regexp_replace(lower(trim(category)), '[^a-z0-9]+', '-', 'g')),
  initcap(trim(category))
from public.products
where trim(category) <> ''
  and length(trim(both '-' from regexp_replace(lower(trim(category)), '[^a-z0-9]+', '-', 'g'))) between 1 and 60
on conflict (slug) do nothing;
