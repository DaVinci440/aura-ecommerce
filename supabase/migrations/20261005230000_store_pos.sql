create table if not exists public.products (
  id text primary key,
  name text not null,
  description text not null default '',
  category text not null,
  sizes jsonb not null default '[]'::jsonb,
  colors jsonb not null default '[]'::jsonb,
  price numeric(12,2) not null check (price >= 0),
  original_price numeric(12,2),
  stock integer not null default 0 check (stock >= 0),
  image_url text not null default '',
  secondary_images jsonb not null default '[]'::jsonb,
  rating numeric(3,2) not null default 0,
  reviews_count integer not null default 0,
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  channel text not null default 'online' check (channel in ('online','pos')),
  subtotal numeric(12,2) not null,
  shipping numeric(12,2) not null default 0,
  tax numeric(12,2) not null default 0,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending','paid','shipped','delivered','cancelled')),
  payment_method text not null check (payment_method in ('stripe','paypal','mobile_money','cash','card')),
  payment_details jsonb not null default '{}'::jsonb,
  shipping_address jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  product_id text not null references public.products(id),
  product_name text not null,
  product_image text not null default '',
  size text,
  color text,
  quantity integer not null check (quantity > 0),
  price numeric(12,2) not null check (price >= 0)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id),
  order_id text references public.orders(id) on delete set null,
  quantity_change integer not null,
  reason text not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists products_category_idx on public.products(category);
create index if not exists orders_user_idx on public.orders(user_id, created_at desc);
create index if not exists orders_channel_idx on public.orders(channel, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists inventory_movements_product_idx on public.inventory_movements(product_id, created_at desc);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.inventory_movements enable row level security;

drop policy if exists "public can read products" on public.products;
create policy "public can read products" on public.products for select to anon, authenticated using (true);

drop policy if exists "users can read own orders" on public.orders;
create policy "users can read own orders" on public.orders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "users can read own order items" on public.order_items;
create policy "users can read own order items" on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and o.user_id=(select auth.uid())));

create or replace function public.create_store_order(
  p_user_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_channel text,
  p_payment_method text,
  p_payment_details jsonb,
  p_shipping_address jsonb,
  p_shipping numeric,
  p_tax_rate numeric,
  p_discount numeric,
  p_items jsonb
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  product_row public.products%rowtype;
  order_id text := case when p_channel='pos' then 'POS-' else 'ORD-' end || to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS') || '-' || substr(md5(random()::text),1,5);
  subtotal numeric(12,2) := 0;
  tax numeric(12,2);
  total numeric(12,2);
  qty integer;
  unit_price numeric(12,2);
  line_total numeric(12,2);
begin
  if p_channel not in ('online','pos') then raise exception 'Invalid order channel'; end if;
  if p_payment_method not in ('stripe','paypal','mobile_money','cash','card') then raise exception 'Invalid payment method'; end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'At least one item is required'; end if;

  for item in select * from jsonb_array_elements(p_items) loop
    qty := greatest(1, coalesce((item->>'quantity')::integer,0));
    select * into product_row from public.products where id=(item->>'productId') for update;
    if not found then raise exception 'Product % not found', item->>'productId'; end if;
    if product_row.stock < qty then raise exception 'Insufficient stock for % (available %, requested %)', product_row.name, product_row.stock, qty; end if;
    unit_price := product_row.price;
    line_total := unit_price * qty;
    subtotal := subtotal + line_total;
  end loop;

  tax := round(greatest(0, subtotal - coalesce(p_discount,0)) * greatest(0,p_tax_rate), 2);
  total := round(subtotal + coalesce(p_shipping,0) + tax - coalesce(p_discount,0), 2);

  insert into public.orders(id,user_id,customer_name,customer_email,channel,subtotal,shipping,tax,discount,total,status,payment_method,payment_details,shipping_address)
  values(order_id,p_user_id,p_customer_name,p_customer_email,p_channel,subtotal,coalesce(p_shipping,0),tax,coalesce(p_discount,0),total,case when p_channel='pos' then 'paid' else 'pending' end,p_payment_method,coalesce(p_payment_details,'{}'::jsonb),coalesce(p_shipping_address,'{}'::jsonb));

  for item in select * from jsonb_array_elements(p_items) loop
    qty := greatest(1, (item->>'quantity')::integer);
    select * into product_row from public.products where id=(item->>'productId') for update;
    insert into public.order_items(order_id,product_id,product_name,product_image,size,color,quantity,price)
    values(order_id,product_row.id,product_row.name,product_row.image_url,item->>'size',item->>'color',qty,product_row.price);
    update public.products set stock=stock-qty, updated_at=now() where id=product_row.id;
    insert into public.inventory_movements(product_id,order_id,quantity_change,reason,actor_user_id)
    values(product_row.id,order_id,-qty,case when p_channel='pos' then 'POS sale' else 'Online sale' end,p_user_id);
  end loop;

  return order_id;
end;
$$;

revoke all on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb) from public, anon, authenticated;
grant execute on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb) to service_role;

-- Add tables to Realtime once, so open storefront/POS screens receive stock changes.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='products') then
    alter publication supabase_realtime add table public.products;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='orders') then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
