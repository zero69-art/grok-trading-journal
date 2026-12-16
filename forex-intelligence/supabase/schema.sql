-- Run this in the Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.broker_accounts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 platform text not null check (platform in ('mt4','mt5')),
 server text not null,
 metaapi_account_id text not null unique,
 state text not null default 'DRAFT',
 configuration_url text,
 account_currency text not null default 'USD',
 last_synced_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists broker_accounts_user_id_idx on public.broker_accounts(user_id);
create table if not exists public.trades (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 broker_account_id uuid references public.broker_accounts(id) on delete set null,
 metaapi_deal_id text,
 position_id text,
 date timestamptz not null,
 symbol text not null,
 direction text not null check (direction in ('Buy','Sell')),
 volume numeric(18,6) not null default 0,
 price numeric(24,10),
 pnl numeric(18,4) not null default 0,
 commission numeric(18,4) not null default 0,
 swap numeric(18,4) not null default 0,
 entry_type text,
 source text not null default 'manual' check (source in ('manual','mt4_mt5')),
 strategy text not null default '',
 notes text not null default '',
 raw_data jsonb,
 created_at timestamptz not null default now()
);
drop index if exists public.trades_broker_deal_unique;
create unique index trades_broker_deal_unique on public.trades(broker_account_id,metaapi_deal_id);
create index if not exists trades_user_date_idx on public.trades(user_id,date desc);
create index if not exists trades_account_date_idx on public.trades(broker_account_id,date desc);
alter table public.broker_accounts enable row level security;
alter table public.trades enable row level security;
drop policy if exists "Users manage own broker accounts" on public.broker_accounts;
create policy "Users manage own broker accounts" on public.broker_accounts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own trades" on public.trades;
create policy "Users manage own trades" on public.trades for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- No anonymous policies. Keep MetaApi token only in server environment variables.
