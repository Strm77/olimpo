-- Olimpo: Máquina do Tempo (cartas para o eu do futuro).
--
-- Regra principal: a carta só pode ser lida a partir do dia programado, e quem decide
-- isso é o relógio do SERVIDOR (now()), não o do celular. Por isso:
--   * ninguém lê a tabela diretamente (RLS ligada e nenhuma política de leitura);
--   * o app só usa as funções abaixo, que devolvem o texto apenas quando a data chega;
--   * a carta lacrada não pode ser editada; pode só ser apagada pelo dono.
-- O envio por e-mail é feito pela Edge Function `maquina-do-tempo` (supabase/functions),
-- chamada de hora em hora pelo pg_cron (veja o fim deste arquivo).

create table if not exists public.olimpo_cartas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titulo text not null default '' check (char_length(titulo) <= 120),
  conteudo text not null check (char_length(conteudo) between 1 and 20000),
  abrir_em timestamptz not null,
  enviar_email boolean not null default true,
  criada_em timestamptz not null default now(),
  enviada_em timestamptz,
  aberta_em timestamptz
);

create index if not exists olimpo_cartas_user on public.olimpo_cartas (user_id, abrir_em);
create index if not exists olimpo_cartas_envio on public.olimpo_cartas (abrir_em) where enviar_email and enviada_em is null;

alter table public.olimpo_cartas enable row level security;
-- sem políticas: nem o dono lê a tabela direto. Tudo passa pelas funções.
revoke all on public.olimpo_cartas from anon, authenticated;

-- lacra uma carta nova (a data tem de ser no futuro e no máximo daqui a 50 anos)
create or replace function public.olimpo_carta_lacrar(p_titulo text, p_conteudo text, p_abrir_em timestamptz, p_enviar_email boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  novo uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_abrir_em <= now() then
    raise exception 'A data de abertura precisa estar no futuro.' using errcode = '22023';
  end if;
  if p_abrir_em > now() + interval '50 years' then
    raise exception 'A data de abertura pode ser de no máximo 50 anos.' using errcode = '22023';
  end if;
  if (select count(*) from public.olimpo_cartas where user_id = auth.uid() and criada_em > now() - interval '1 day') >= 50 then
    raise exception 'Muitas cartas em um dia. Tente amanhã.' using errcode = '54000';
  end if;
  insert into public.olimpo_cartas (user_id, titulo, conteudo, abrir_em, enviar_email)
  values (auth.uid(), left(coalesce(btrim(p_titulo), ''), 120), p_conteudo, p_abrir_em, coalesce(p_enviar_email, true))
  returning id into novo;
  return novo;
end;
$$;

-- lista as cartas do usuário. O texto só vem quando a data já chegou (relógio do servidor).
create or replace function public.olimpo_cartas_listar()
returns table (
  id uuid,
  titulo text,
  abrir_em timestamptz,
  criada_em timestamptz,
  enviar_email boolean,
  enviada_em timestamptz,
  aberta_em timestamptz,
  liberada boolean,
  conteudo text,
  agora timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.titulo, c.abrir_em, c.criada_em, c.enviar_email, c.enviada_em, c.aberta_em,
         now() >= c.abrir_em,
         case when now() >= c.abrir_em then c.conteudo end,
         now()
    from public.olimpo_cartas c
   where c.user_id = auth.uid()
   order by c.abrir_em;
$$;

-- marca a carta como aberta (só funciona depois da data)
create or replace function public.olimpo_carta_abrir(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  texto text;
begin
  update public.olimpo_cartas
     set aberta_em = coalesce(aberta_em, now())
   where id = p_id and user_id = auth.uid() and now() >= abrir_em
  returning conteudo into texto;
  if texto is null then
    raise exception 'Esta carta ainda está lacrada.' using errcode = '42501';
  end if;
  return texto;
end;
$$;

-- apaga uma carta do próprio usuário (lacrada ou não)
create or replace function public.olimpo_carta_apagar(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.olimpo_cartas where id = p_id and user_id = auth.uid();
$$;

revoke all on function public.olimpo_carta_lacrar(text, text, timestamptz, boolean) from public, anon;
revoke all on function public.olimpo_cartas_listar() from public, anon;
revoke all on function public.olimpo_carta_abrir(uuid) from public, anon;
revoke all on function public.olimpo_carta_apagar(uuid) from public, anon;
grant execute on function public.olimpo_carta_lacrar(text, text, timestamptz, boolean) to authenticated;
grant execute on function public.olimpo_cartas_listar() to authenticated;
grant execute on function public.olimpo_carta_abrir(uuid) to authenticated;
grant execute on function public.olimpo_carta_apagar(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Envio por e-mail (rodar depois de publicar a Edge Function `maquina-do-tempo`).
-- Troque <PROJETO> pelo id do projeto e <SEGREDO> pelo mesmo valor do segredo
-- CRON_SECRET configurado na função. Precisa das extensões pg_cron e pg_net.
--
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
-- select cron.schedule(
--   'olimpo-maquina-do-tempo',
--   '5 * * * *',  -- de hora em hora, no minuto 5
--   $$ select net.http_post(
--        url := 'https://<PROJETO>.supabase.co/functions/v1/maquina-do-tempo',
--        headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<SEGREDO>'),
--        body := '{}'::jsonb
--      ); $$
-- );
