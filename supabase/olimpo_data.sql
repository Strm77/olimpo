-- Olimpo: tabela de dados de cada usuário (aplicada no projeto Supabase do app).
-- Uma linha por "gaveta": cofrinho:contas, shark:artes, tarefas, perfil...
create table if not exists public.olimpo_data (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  key text not null check (char_length(key) between 1 and 120),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.olimpo_data enable row level security;

-- cada pessoa só vê e mexe nos próprios dados
create policy "olimpo: ler os próprios dados" on public.olimpo_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "olimpo: criar os próprios dados" on public.olimpo_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "olimpo: alterar os próprios dados" on public.olimpo_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "olimpo: apagar os próprios dados" on public.olimpo_data
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.olimpo_data from anon;
grant select, insert, update, delete on public.olimpo_data to authenticated;

-- updated_at sempre com a hora do servidor (não depende do relógio de cada aparelho)
create or replace function public.olimpo_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists olimpo_data_touch on public.olimpo_data;
create trigger olimpo_data_touch
  before insert or update on public.olimpo_data
  for each row execute function public.olimpo_touch_updated_at();
