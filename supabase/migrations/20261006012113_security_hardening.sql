-- Keep Data API access explicit. The server uses service_role for trusted
-- operations; browser clients only need public product reads and own-order reads.
revoke all on table public.users, public.activities, public.password_reset_tokens, public.specs
  from public, anon, authenticated;
grant all on table public.users, public.activities, public.password_reset_tokens, public.specs
  to service_role;

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

revoke all on table public.products, public.orders, public.order_items, public.inventory_movements
  from public, anon, authenticated;
grant select on table public.products to anon, authenticated;
grant select on table public.orders, public.order_items to authenticated;
grant all on table public.products, public.orders, public.order_items, public.inventory_movements
  to service_role;

-- SECURITY DEFINER code must not resolve attacker-controlled objects through
-- a writable schema on its search path. Its table references are schema-qualified.
alter function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb)
  set search_path to '';
revoke all on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb)
  from public, anon, authenticated;
grant execute on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb)
  to service_role;

-- Revalidate quantities after grouping duplicate product lines so clients cannot
-- oversell by splitting one product across multiple size/color rows.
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
set search_path = ''
as $$
declare
  item jsonb;
  request_row record;
  product_row public.products%rowtype;
  order_id text := case when p_channel='pos' then 'POS-' else 'ORD-' end || to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS') || '-' || substr(md5(random()::text),1,5);
  subtotal numeric(12,2) := 0;
  tax numeric(12,2);
  total numeric(12,2);
  qty integer;
begin
  if p_channel not in ('online','pos') then raise exception 'Invalid order channel'; end if;
  if p_payment_method not in ('stripe','paypal','mobile_money','cash','card') then raise exception 'Invalid payment method'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then raise exception 'Invalid order items'; end if;
  if coalesce(p_shipping,0) < 0 or coalesce(p_tax_rate,0) < 0 or p_tax_rate > 1 or coalesce(p_discount,0) < 0 then raise exception 'Invalid order totals'; end if;
  if coalesce(p_customer_name,'') = '' or length(p_customer_name) > 160 or coalesce(p_customer_email,'') = '' or length(p_customer_email) > 320 then raise exception 'Invalid customer details'; end if;

  for request_row in
    select entry.value->>'productId' as product_id, sum((entry.value->>'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as entry(value)
    group by entry.value->>'productId'
    order by entry.value->>'productId'
  loop
    if request_row.product_id is null or request_row.product_id = '' or request_row.quantity <= 0 or request_row.quantity > 2500 then raise exception 'Invalid product quantity'; end if;
    select * into product_row from public.products where id=request_row.product_id for update;
    if not found then raise exception 'Product % not found', request_row.product_id; end if;
    if product_row.stock < request_row.quantity then raise exception 'Insufficient stock for % (available %, requested %)', product_row.name, product_row.stock, request_row.quantity; end if;
    subtotal := subtotal + product_row.price * request_row.quantity;
  end loop;

  if coalesce(p_discount,0) > subtotal then raise exception 'Discount cannot exceed subtotal'; end if;
  tax := round(greatest(0, subtotal - coalesce(p_discount,0)) * greatest(0,p_tax_rate), 2);
  total := round(subtotal + coalesce(p_shipping,0) + tax - coalesce(p_discount,0), 2);
  order_id := case when p_channel='pos' then 'POS-' else 'ORD-' end || to_char(clock_timestamp(),'YYYYMMDDHH24MISSMS') || '-' || substr(md5(random()::text),1,5);

  insert into public.orders(id,user_id,customer_name,customer_email,channel,subtotal,shipping,tax,discount,total,status,payment_method,payment_details,shipping_address)
  values(order_id,p_user_id,p_customer_name,p_customer_email,p_channel,subtotal,coalesce(p_shipping,0),tax,coalesce(p_discount,0),total,case when p_channel='pos' then 'paid' else 'pending' end,p_payment_method,coalesce(p_payment_details,'{}'::jsonb),coalesce(p_shipping_address,'{}'::jsonb));

  for item in select entry.value from jsonb_array_elements(p_items) as entry(value) loop
    qty := (item->>'quantity')::integer;
    select * into product_row from public.products where id=(item->>'productId');
    insert into public.order_items(order_id,product_id,product_name,product_image,size,color,quantity,price)
    values(order_id,product_row.id,product_row.name,product_row.image_url,item->>'size',item->>'color',qty,product_row.price);
    update public.products set stock=stock-qty, updated_at=now() where id=product_row.id;
    insert into public.inventory_movements(product_id,order_id,quantity_change,reason,actor_user_id)
    values(product_row.id,order_id,-qty,case when p_channel='pos' then 'POS sale' else 'Online sale' end,p_user_id);
  end loop;
  return order_id;
end;
$$;

revoke all on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb)
  from public, anon, authenticated;
grant execute on function public.create_store_order(uuid,text,text,text,text,jsonb,jsonb,numeric,numeric,numeric,jsonb)
  to service_role;
