-- Fully Dosed store schema (customers, saved addresses, orders).
--
-- Run this ONCE in Supabase: Project -> SQL Editor -> New query -> paste -> Run.
-- It is idempotent, so running it again is safe.
--
-- All writes happen through the serverless API (api/*.js) using the service-role
-- key, which bypasses RLS. Row Level Security below only lets a signed-in
-- customer READ their own rows if the browser ever queries Supabase directly.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  phone text,
  line1 text,
  line2 text,
  city text,
  state text,
  pincode text,
  is_default boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001),
  user_id uuid references auth.users(id) on delete set null,
  customer_email text,
  status text not null default 'pending'
    check (status in ('pending','paid','shipped','delivered','cancelled','failed')),
  items jsonb not null,
  subtotal_paise int,
  shipping_paise int,
  total_paise int,
  currency text not null default 'INR',
  address jsonb,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  tracking text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists addresses_user_id_idx on public.addresses (user_id);
create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_razorpay_order_id_idx on public.orders (razorpay_order_id);

alter table public.profiles enable row level security;
alter table public.addresses enable row level security;
alter table public.orders enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "addresses: read own" on public.addresses;
create policy "addresses: read own" on public.addresses
  for select using (user_id = auth.uid());

drop policy if exists "orders: read own" on public.orders;
create policy "orders: read own" on public.orders
  for select using (user_id = auth.uid());

-- Create a profile row automatically whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
