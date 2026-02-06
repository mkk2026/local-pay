-- Local Pay (M-Pesa Payment Link Generator) schema
-- Apply this in Supabase SQL Editor.

-- Enable uuid generation (Supabase usually has this already)
create extension if not exists "pgcrypto";

-- Stores M-Pesa Daraja credentials.
-- IMPORTANT: This stores secrets in plaintext. For production, use a proper secrets manager (e.g., Supabase Vault) or encrypt at rest.
create table if not exists public.mpesa_credentials (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  environment text not null default 'sandbox' check (environment in ('sandbox', 'production')),

  consumer_key text not null,
  consumer_secret text not null,
  business_shortcode text not null,
  passkey text not null,

  account_reference text null,
  transaction_desc text null,
  callback_url text null
);

create index if not exists mpesa_credentials_created_at_idx
  on public.mpesa_credentials (created_at desc);

-- Products users can create payment links for.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  name text not null,
  price_kes integer not null check (price_kes > 0)
);

create index if not exists products_created_at_idx
  on public.products (created_at desc);

-- Generated payment links (snapshot values stored for immutability).
create table if not exists public.payment_links (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  product_id uuid not null references public.products(id) on delete restrict,

  product_name_snapshot text not null,
  amount_kes_snapshot integer not null check (amount_kes_snapshot > 0),

  is_active boolean not null default true
);

create index if not exists payment_links_created_at_idx
  on public.payment_links (created_at desc);

-- Individual payment attempts for a given payment link.
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  payment_link_id uuid not null references public.payment_links(id) on delete cascade,
  customer_phone text not null,
  amount numeric not null,
  status text not null default 'initiated',
  checkout_request_id text null,
  mpesa_receipt_number text null,
  gateway_response jsonb null,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_checkout_id
  on public.transactions (checkout_request_id);


