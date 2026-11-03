create unique index if not exists orders_pos_client_sale_id_idx
  on public.orders ((payment_details ->> 'client_sale_id'))
  where channel = 'pos' and payment_details ? 'client_sale_id';
