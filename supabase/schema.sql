-- Snap Macros cloud backup: run this once in your Supabase project
-- (Dashboard -> SQL Editor -> New query -> paste -> Run).
--
-- Every row belongs to the signed-in user, and Row Level Security makes sure
-- each account can only read and write its own rows.

-- When a phone sends an older copy of a row than the one already stored,
-- keep the newer one. Also stamp each change with the server time, which
-- phones use to ask "what changed since I last synced?".
create or replace function public.snapmacros_touch()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return old;
  end if;
  new.server_updated_at := now();
  return new;
end;
$$;

-- Food log entries
create table if not exists public.entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  date text not null,
  ts bigint not null,
  slot text not null,
  name text not null,
  grams real not null,
  kcal real not null,
  protein real not null,
  carbs real not null,
  fat real not null,
  source text not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists entries_sync on public.entries (user_id, server_updated_at);

-- Settings such as goals (key -> JSON text)
create table if not exists public.settings (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null,
  value text not null,
  updated_at bigint not null,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index if not exists settings_sync on public.settings (user_id, server_updated_at);

-- Scanned and hand-entered barcode products (nutrition per 100 g)
create table if not exists public.products (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  barcode text not null,
  name text not null,
  brand text not null,
  kcal real not null,
  protein real not null,
  carbs real not null,
  fat real not null,
  serving real,
  serving_label text not null,
  source text not null,
  fetched_at bigint not null,
  updated_at bigint not null,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, barcode)
);
create index if not exists products_sync on public.products (user_id, server_updated_at);

-- Added later: fiber and sugar (g) and sodium (mg). NULL means unknown.
-- Safe to run again on an existing project.
alter table public.entries add column if not exists fiber real;
alter table public.entries add column if not exists sugar real;
alter table public.entries add column if not exists sodium real;
alter table public.products add column if not exists fiber real;
alter table public.products add column if not exists sugar real;
alter table public.products add column if not exists sodium real;

-- Added later: fat types, cholesterol, minerals and vitamins as a small JSON object
-- (see src/lib/micros.ts). NULL means unknown. Safe to run again.
alter table public.entries add column if not exists micros text;
alter table public.products add column if not exists micros text;

-- Let signed-in users reach the tables through the Data API (row level security
-- below still limits each person to their own rows).
grant select, insert, update, delete on public.entries, public.settings, public.products to authenticated;

-- Triggers
drop trigger if exists entries_touch on public.entries;
create trigger entries_touch before insert or update on public.entries
  for each row execute function public.snapmacros_touch();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before insert or update on public.settings
  for each row execute function public.snapmacros_touch();
drop trigger if exists products_touch on public.products;
create trigger products_touch before insert or update on public.products
  for each row execute function public.snapmacros_touch();

-- Row Level Security: each user sees and changes only their own rows
alter table public.entries enable row level security;
alter table public.settings enable row level security;
alter table public.products enable row level security;

drop policy if exists "own entries" on public.entries;
create policy "own entries" on public.entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own products" on public.products;
create policy "own products" on public.products
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- "Delete my account" in the app: removes the signed-in user. Their entries, settings and
-- products go with it (on delete cascade). Runs with the owner's rights, but only ever
-- deletes the caller's own account.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
