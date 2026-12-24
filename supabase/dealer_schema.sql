-- Fully Dosed dealer commerce schema (dealers, pricing rules, schemes, coupons,
-- inventory, dealer orders, credit ledger, staff).
--
-- Run ONCE in Supabase -> SQL Editor, AFTER supabase/schema.sql. Idempotent.
-- Existing tables (profiles, addresses, orders) are not touched.
--
-- All access goes through the serverless API with the service-role key.
-- RLS is enabled with no policies, so the browser (anon key) can read nothing here.

create table if not exists public.dealer_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  discount_pct numeric(5,2) not null default 0 check (discount_pct >= 0 and discount_pct <= 100),
  sort int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.dealers (
  id uuid primary key default gen_random_uuid(),
  code bigint generated always as identity (start with 1001),
  user_id uuid unique references auth.users(id) on delete set null,
  business_name text not null,
  contact_name text,
  phone text,
  email text,
  gst_number text,
  billing_address jsonb,
  shipping_address jsonb,
  category_id uuid references public.dealer_categories(id) on delete set null,
  discount_pct numeric(5,2) check (discount_pct is null or (discount_pct >= 0 and discount_pct <= 100)),
  status text not null default 'pending' check (status in ('pending','approved','rejected','inactive')),
  allow_credit boolean not null default false,
  credit_limit_paise bigint not null default 0 check (credit_limit_paise >= 0),
  credit_days int not null default 0 check (credit_days >= 0),
  notes text,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists dealers_status_idx on public.dealers (status);

-- Pricing rules. kind 'pct' = percent off; 'fixed_price' = unit price in rupees.
-- Scope: dealer_id (one dealer) / category_id (a dealer category) / neither (everyone).
-- Target: all products, one sku (or a whole product id), a product category, or a brand.
create table if not exists public.price_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  target_type text not null default 'all' check (target_type in ('all','sku','category','brand')),
  target_value text,
  dealer_id uuid references public.dealers(id) on delete cascade,
  category_id uuid references public.dealer_categories(id) on delete cascade,
  kind text not null default 'pct' check (kind in ('pct','fixed_price')),
  value numeric(12,2) not null check (value >= 0),
  min_qty int not null default 1 check (min_qty >= 1),
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.schemes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  type text not null check (type in ('buy_x_get_y','qty_slab','order_value','combo','category','free_product')),
  config jsonb not null default '{}'::jsonb,
  eligible_categories uuid[] not null default '{}',
  eligible_dealers uuid[] not null default '{}',
  priority int not null default 100,
  stackable boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses int check (max_uses is null or max_uses > 0),
  per_dealer_limit int check (per_dealer_limit is null or per_dealer_limit > 0),
  used_count int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  name text,
  discount_type text not null check (discount_type in ('pct','fixed','free_shipping')),
  value numeric(12,2) not null default 0 check (value >= 0),
  min_cart numeric(12,2) not null default 0,
  max_discount numeric(12,2),
  config jsonb not null default '{}'::jsonb,   -- {products:[], categories:[]}
  eligible_categories uuid[] not null default '{}',
  eligible_dealers uuid[] not null default '{}',
  first_order_only boolean not null default false,
  stackable boolean not null default true,     -- may be combined with schemes
  starts_at timestamptz,
  ends_at timestamptz,
  max_uses int check (max_uses is null or max_uses > 0),
  per_dealer_limit int check (per_dealer_limit is null or per_dealer_limit > 0),
  used_count int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory (
  sku text primary key,
  name text,
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0),
  low_threshold int not null default 10,
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id bigint generated always as identity primary key,
  sku text not null,
  delta int not null,
  reason text not null,
  order_id uuid,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_sku_idx on public.stock_movements (sku, created_at desc);

create sequence if not exists public.dealer_invoice_seq start 1;

create table if not exists public.dealer_orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 5001),
  dealer_id uuid not null references public.dealers(id),
  status text not null default 'pending' check (status in
    ('pending','confirmed','processing','packed','dispatched','shipped','delivered','cancelled','returned')),
  payment_method text not null default 'online' check (payment_method in ('online','credit')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','credit','refunded')),
  items jsonb not null,
  free_items jsonb not null default '[]'::jsonb,
  stock_items jsonb not null default '[]'::jsonb,       -- [{sku,qty}] incl. free goods
  snapshot jsonb not null,                              -- full pricing breakdown at purchase time
  subtotal_paise bigint not null,                       -- at dealer prices, before schemes/coupon
  discount_paise bigint not null default 0,             -- schemes + coupon
  taxable_paise bigint not null,
  gst_paise bigint not null,
  shipping_paise bigint not null default 0,
  total_paise bigint not null,
  coupon_code text,
  address jsonb,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  invoice_no text,
  tracking text,
  stock_state text not null default 'none' check (stock_state in ('none','reserved','committed','released')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists dealer_orders_dealer_idx on public.dealer_orders (dealer_id, created_at desc);
create index if not exists dealer_orders_status_idx on public.dealer_orders (status);

create table if not exists public.coupon_usage (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  order_id uuid not null references public.dealer_orders(id) on delete cascade,
  discount_paise bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists coupon_usage_idx on public.coupon_usage (coupon_id, dealer_id);

create table if not exists public.scheme_usage (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.schemes(id) on delete cascade,
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  order_id uuid not null references public.dealer_orders(id) on delete cascade,
  benefit_paise bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists scheme_usage_idx on public.scheme_usage (scheme_id, dealer_id);

-- Credit ledger: amount_paise > 0 raises what the dealer owes; < 0 is a payment/credit note.
create table if not exists public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid not null references public.dealers(id) on delete cascade,
  kind text not null check (kind in ('order','payment','adjustment')),
  amount_paise bigint not null,
  order_id uuid references public.dealer_orders(id) on delete set null,
  due_date date,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_dealer_idx on public.credit_ledger (dealer_id, created_at desc);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  role text not null check (role in ('super_admin','business_owner','sales_manager','dealer_manager','accounts','warehouse')),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  dealer_id uuid,
  event text not null,
  channel text not null,
  status text not null,
  payload jsonb,
  error text,
  created_at timestamptz not null default now()
);

alter table public.dealer_categories enable row level security;
alter table public.dealers enable row level security;
alter table public.price_rules enable row level security;
alter table public.app_settings enable row level security;
alter table public.schemes enable row level security;
alter table public.coupons enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_movements enable row level security;
alter table public.dealer_orders enable row level security;
alter table public.coupon_usage enable row level security;
alter table public.scheme_usage enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.staff enable row level security;
alter table public.notifications enable row level security;

-- Starter categories (the discount percentages are placeholders: change them in the admin).
insert into public.dealer_categories (name, discount_pct, sort) values
  ('Premium Dealer', 0, 10), ('Distributor', 0, 20), ('Super Stockist', 0, 30),
  ('Wholesaler', 0, 40), ('Retailer', 0, 50)
on conflict (name) do nothing;

/* ------------------------------------------------------------------ *
 * Stock + order functions. They run as one transaction each, so two  *
 * simultaneous orders can never both take the last unit.             *
 * ------------------------------------------------------------------ */

-- p_items: [{"sku":"...","qty":n}]. SKUs without an inventory row are untracked (unlimited).
create or replace function public.fd_reserve_stock(p_items jsonb)
returns void language plpgsql as $$
declare r record; n int;
begin
  for r in select (e->>'sku') as sku, sum((e->>'qty')::int)::int as qty
           from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    if r.qty < 1 then continue; end if;
    if not exists (select 1 from public.inventory where sku = r.sku) then continue; end if;
    update public.inventory set reserved = reserved + r.qty, updated_at = now()
      where sku = r.sku and stock - reserved >= r.qty;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'OUT_OF_STOCK:%', r.sku; end if;
  end loop;
end $$;

create or replace function public.fd_release_stock(p_items jsonb)
returns void language plpgsql as $$
declare r record;
begin
  for r in select (e->>'sku') as sku, sum((e->>'qty')::int)::int as qty
           from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    update public.inventory set reserved = greatest(reserved - r.qty, 0), updated_at = now() where sku = r.sku;
  end loop;
end $$;

-- Claims coupon + scheme usage for an order; raises if a limit was reached meanwhile.
create or replace function public.fd_claim_usage(p_order uuid)
returns void language plpgsql as $$
declare o public.dealer_orders; s jsonb; cid uuid; n int; per int; used int;
begin
  select * into o from public.dealer_orders where id = p_order;
  if not found then raise exception 'NO_ORDER'; end if;
  if (o.snapshot->'coupon'->>'id') is not null and coalesce((o.snapshot->'coupon'->>'valid')::boolean, false) then
    cid := (o.snapshot->'coupon'->>'id')::uuid;
    update public.coupons set used_count = used_count + 1
      where id = cid and (max_uses is null or used_count < max_uses);
    get diagnostics n = row_count;
    if n = 0 then raise exception 'COUPON_LIMIT'; end if;
    select per_dealer_limit into per from public.coupons where id = cid;
    select count(*) into used from public.coupon_usage where coupon_id = cid and dealer_id = o.dealer_id;
    if per is not null and used >= per then raise exception 'COUPON_LIMIT'; end if;
    insert into public.coupon_usage (coupon_id, dealer_id, order_id, discount_paise)
      values (cid, o.dealer_id, o.id, coalesce((o.snapshot->'coupon'->>'discountP')::bigint, 0));
  end if;
  for s in select * from jsonb_array_elements(coalesce(o.snapshot->'schemes', '[]'::jsonb)) loop
    cid := (s->>'id')::uuid;
    update public.schemes set used_count = used_count + 1
      where id = cid and (max_uses is null or used_count < max_uses);
    get diagnostics n = row_count;
    if n = 0 then raise exception 'SCHEME_LIMIT'; end if;
    select per_dealer_limit into per from public.schemes where id = cid;
    select count(*) into used from public.scheme_usage where scheme_id = cid and dealer_id = o.dealer_id;
    if per is not null and used >= per then raise exception 'SCHEME_LIMIT'; end if;
    insert into public.scheme_usage (scheme_id, dealer_id, order_id, benefit_paise)
      values (cid, o.dealer_id, o.id, coalesce((s->>'benefitP')::bigint, 0));
  end loop;
end $$;

-- Charges a credit order to the dealer's ledger after checking the limit (dealer row locked).
create or replace function public.fd_credit_charge(p_order uuid)
returns void language plpgsql as $$
declare o public.dealer_orders; d public.dealers; owed bigint;
begin
  select * into o from public.dealer_orders where id = p_order for update;
  if not found then raise exception 'NO_ORDER'; end if;
  select * into d from public.dealers where id = o.dealer_id for update;
  if not d.allow_credit then raise exception 'CREDIT_DISABLED'; end if;
  select coalesce(sum(amount_paise), 0) into owed from public.credit_ledger where dealer_id = d.id;
  if owed + o.total_paise > d.credit_limit_paise then raise exception 'CREDIT_LIMIT'; end if;
  if not exists (select 1 from public.credit_ledger where order_id = o.id and kind = 'order') then
    insert into public.credit_ledger (dealer_id, kind, amount_paise, order_id, due_date, note)
      values (d.id, 'order', o.total_paise, o.id, (now() + make_interval(days => d.credit_days))::date, 'Order #' || o.number);
  end if;
end $$;

-- Idempotent: marks an order confirmed, commits reserved stock, issues the invoice number.
create or replace function public.fd_confirm_order(p_order uuid, p_payment_id text default null)
returns public.dealer_orders language plpgsql as $$
declare o public.dealer_orders; r record;
begin
  select * into o from public.dealer_orders where id = p_order for update;
  if not found then raise exception 'NO_ORDER'; end if;
  if o.status <> 'pending' then return o; end if;
  if o.stock_state = 'reserved' then
    for r in select (e->>'sku') as sku, sum((e->>'qty')::int)::int as qty
             from jsonb_array_elements(o.stock_items) e group by 1 order by 1 loop
      update public.inventory set stock = greatest(stock - r.qty, 0), reserved = greatest(reserved - r.qty, 0), updated_at = now()
        where sku = r.sku;
      if found then
        insert into public.stock_movements (sku, delta, reason, order_id) values (r.sku, -r.qty, 'order', o.id);
      end if;
    end loop;
  end if;
  update public.dealer_orders set
    status = 'confirmed',
    payment_status = case when payment_method = 'credit' then 'credit' else 'paid' end,
    paid_at = case when payment_method = 'credit' then null else now() end,
    razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
    invoice_no = coalesce(invoice_no, 'FD-INV-' || lpad(nextval('public.dealer_invoice_seq')::text, 6, '0')),
    stock_state = case when stock_state = 'reserved' then 'committed' else stock_state end,
    updated_at = now()
  where id = p_order returning * into o;
  return o;
end $$;

-- Cancels/returns/fails an order: gives back stock, usage and credit. Idempotent.
create or replace function public.fd_release_order(p_order uuid, p_status text default 'cancelled', p_payment_status text default null)
returns public.dealer_orders language plpgsql as $$
declare o public.dealer_orders; r record; cid uuid;
begin
  select * into o from public.dealer_orders where id = p_order for update;
  if not found then raise exception 'NO_ORDER'; end if;
  if o.status in ('cancelled','returned') then return o; end if;
  if o.stock_state = 'reserved' then
    perform public.fd_release_stock(o.stock_items);
  elsif o.stock_state = 'committed' then
    for r in select (e->>'sku') as sku, sum((e->>'qty')::int)::int as qty
             from jsonb_array_elements(o.stock_items) e group by 1 order by 1 loop
      update public.inventory set stock = stock + r.qty, updated_at = now() where sku = r.sku;
      if found then
        insert into public.stock_movements (sku, delta, reason, order_id) values (r.sku, r.qty, p_status, o.id);
      end if;
    end loop;
  end if;
  for cid in select coupon_id from public.coupon_usage where order_id = o.id loop
    update public.coupons set used_count = greatest(used_count - 1, 0) where id = cid;
  end loop;
  delete from public.coupon_usage where order_id = o.id;
  for cid in select scheme_id from public.scheme_usage where order_id = o.id loop
    update public.schemes set used_count = greatest(used_count - 1, 0) where id = cid;
  end loop;
  delete from public.scheme_usage where order_id = o.id;
  if exists (select 1 from public.credit_ledger where order_id = o.id and kind = 'order') then
    insert into public.credit_ledger (dealer_id, kind, amount_paise, order_id, note)
      values (o.dealer_id, 'adjustment', -o.total_paise, o.id, 'Order #' || o.number || ' ' || p_status);
  end if;
  update public.dealer_orders set
    status = p_status,
    payment_status = coalesce(p_payment_status, case when payment_status = 'paid' then 'refunded' else payment_status end),
    stock_state = case when stock_state = 'none' then 'none' else 'released' end,
    updated_at = now()
  where id = p_order returning * into o;
  return o;
end $$;

-- Manual stock change from the admin (delta can be negative).
create or replace function public.fd_adjust_stock(p_sku text, p_delta int, p_reason text, p_note text default null, p_name text default null)
returns public.inventory language plpgsql as $$
declare inv public.inventory;
begin
  insert into public.inventory (sku, name, stock) values (p_sku, p_name, 0) on conflict (sku) do nothing;
  update public.inventory set stock = stock + p_delta, name = coalesce(p_name, name), updated_at = now()
    where sku = p_sku returning * into inv;
  insert into public.stock_movements (sku, delta, reason, note) values (p_sku, p_delta, p_reason, p_note);
  return inv;
end $$;
