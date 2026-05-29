-- Ejecutar en Supabase SQL Editor

create table if not exists public.oferente (
  id text primary key,
  name text not null,
  rpe text not null,
  lote_a boolean not null default false,
  lote_b boolean not null default false,
  code text not null unique,
  created_at timestamptz not null default now(),
  constraint oferente_id_9_digits_chk check (id ~ '^[0-9]{9}$'),
  constraint oferente_rpe_max_6_digits_chk check (rpe ~ '^[0-9]{1,6}$'),
  constraint oferente_code_format_chk check (code ~ '^DIE-2026-S01-[A-Z]-[0-9]{3}$')
);

create table if not exists public.lote (
  id bigint generated always as identity primary key,
  lote integer not null,
  lote_type text not null,
  item integer not null,
  item_name text not null,
  province text not null,
  item_price numeric(14, 2) not null,
  total_price numeric(14, 2) not null,
  created_at timestamptz not null default now(),
  constraint lote_type_chk check (lote_type in ('A', 'B')),
  constraint lote_unique_per_type_item unique (lote, lote_type, item)
);

create table if not exists public.result (
  id bigint generated always as identity primary key,
  lote integer not null,
  lote_type text not null,
  encargado text not null references public.oferente(id),
  auxiliar_1 text references public.oferente(id),
  auxiliar_2 text references public.oferente(id),
  created_at timestamptz not null default now(),
  constraint result_lote_type_chk check (lote_type in ('A', 'B'))
);

create unique index if not exists uq_result_encargado_once on public.result(encargado);

-- Estado en vivo compartido entre cargaSorteo y presentacionSorteo
create table if not exists public.live_state (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint live_state_id_chk check (id = 'current')
);

insert into public.live_state (id, payload)
values ('current', '{}'::jsonb)
on conflict (id) do nothing;

alter table public.live_state replica identity full;

alter table public.oferente enable row level security;
alter table public.lote enable row level security;
alter table public.result enable row level security;

drop policy if exists "oferente_select_all" on public.oferente;
create policy "oferente_select_all" on public.oferente for select to anon, authenticated using (true);

drop policy if exists "lote_select_all" on public.lote;
create policy "lote_select_all" on public.lote for select to anon, authenticated using (true);

drop policy if exists "result_select_all" on public.result;
create policy "result_select_all" on public.result for select to anon, authenticated using (true);

drop policy if exists "result_insert_all" on public.result;
create policy "result_insert_all" on public.result for insert to anon, authenticated with check (true);

alter table public.live_state enable row level security;

drop policy if exists "live_state_select_all" on public.live_state;
create policy "live_state_select_all" on public.live_state for select to anon, authenticated using (true);

drop policy if exists "live_state_insert_all" on public.live_state;
create policy "live_state_insert_all" on public.live_state for insert to anon, authenticated with check (true);

drop policy if exists "live_state_update_all" on public.live_state;
create policy "live_state_update_all" on public.live_state for update to anon, authenticated using (true) with check (true);
