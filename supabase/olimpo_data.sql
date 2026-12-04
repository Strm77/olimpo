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

-- Gravação com checagem de versão: só grava se ninguém mudou o registro desde a versão que o app conhece.
-- items: [{ "key": text, "value": jsonb, "expected": timestamptz | null }]
-- expected null = o app acha que o registro ainda não existe.
-- Retorna { "saved": { key: updated_at }, "conflicts": [key, ...] }; nos conflitos o app junta as versões.
create or replace function public.olimpo_save(items jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  it jsonb;
  at timestamptz;
  saved jsonb := '{}'::jsonb;
  conflicts jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  for it in select * from jsonb_array_elements(items) loop
    at := null;
    if it->>'expected' is null then
      insert into public.olimpo_data (user_id, key, value)
      values (auth.uid(), it->>'key', it->'value')
      on conflict (user_id, key) do nothing
      returning updated_at into at;
    else
      update public.olimpo_data
         set value = it->'value'
       where user_id = auth.uid()
         and key = it->>'key'
         and updated_at = (it->>'expected')::timestamptz
      returning updated_at into at;
    end if;
    if at is null then
      conflicts := conflicts || to_jsonb(it->>'key');
    else
      saved := saved || jsonb_build_object(it->>'key', at);
    end if;
  end loop;
  return jsonb_build_object('saved', saved, 'conflicts', conflicts);
end;
$$;

revoke all on function public.olimpo_save(jsonb) from public, anon;
grant execute on function public.olimpo_save(jsonb) to authenticated;
