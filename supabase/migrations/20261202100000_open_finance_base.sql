-- Base do Open Finance (provedor intermediário, ex.: Pluggy). Escrita só pelo servidor (service role).
create table if not exists public.of_connections(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'pluggy',
  item_id text not null,
  institution_name text,
  status text,
  last_sync timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id,item_id)
);
create table if not exists public.of_accounts(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.of_connections(id) on delete cascade,
  ext_id text not null,
  kind text not null check (kind in ('bank','credit')),
  name text not null,
  balance numeric not null default 0,
  credit_limit numeric,
  available_limit numeric,
  due_date date,
  updated_at timestamptz not null default now(),
  unique(user_id,ext_id)
);
create index if not exists of_connections_user_idx on public.of_connections(user_id);
create index if not exists of_accounts_user_idx on public.of_accounts(user_id);
create index if not exists of_accounts_conn_idx on public.of_accounts(connection_id);
alter table public.of_connections enable row level security;
alter table public.of_accounts enable row level security;
drop policy if exists of_conn_select on public.of_connections;
create policy of_conn_select on public.of_connections for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists of_conn_delete on public.of_connections;
create policy of_conn_delete on public.of_connections for delete to authenticated using ((select auth.uid())=user_id);
drop policy if exists of_acc_select on public.of_accounts;
create policy of_acc_select on public.of_accounts for select to authenticated using ((select auth.uid())=user_id);
