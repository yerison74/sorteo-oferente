-- Ejecutar en Supabase SQL Editor si ya tienes el schema anterior sin live_state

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

alter table public.live_state enable row level security;

drop policy if exists "live_state_select_all" on public.live_state;
create policy "live_state_select_all" on public.live_state for select to anon, authenticated using (true);

drop policy if exists "live_state_insert_all" on public.live_state;
create policy "live_state_insert_all" on public.live_state for insert to anon, authenticated with check (true);

drop policy if exists "live_state_update_all" on public.live_state;
create policy "live_state_update_all" on public.live_state for update to anon, authenticated using (true) with check (true);

-- Habilitar Realtime: Dashboard > Database > Replication > supabase_realtime > live_state
-- O ejecutar (si no está ya agregada):
-- alter publication supabase_realtime add table public.live_state;
