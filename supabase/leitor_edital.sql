-- Olimpo: Leitor de Edital (menu do robô).
-- Mesmo banco do Olimpo. Cada pessoa só vê e mexe nas próprias análises:
-- RLS ligada em todas as tabelas e no bucket dos PDFs, sempre por auth.uid().
-- Baseado em db/schema.sql do pacote "leitor-edital", com owner_id ligado a auth.users.

create table if not exists public.leitor_edital (
  id            text primary key check (char_length(id) between 1 and 64),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome          text not null default '' check (char_length(nome) <= 200),
  nota          text not null default '',
  status        text not null default 'analisando' check (status in ('analisando', 'pronto', 'erro')),
  erro          text,
  n_paginas     int not null default 0,
  parcial       boolean not null default false,
  arquivos      jsonb not null default '[]',   -- [{name, pages, pdfId}] (pdfId = caminho no bucket)
  analise       jsonb not null default '{}',   -- {a, b, c}
  marcacoes     jsonb not null default '{}',   -- status alterados à mão: {"hab.juridica.0": "ok"}
  checklist     jsonb not null default '{}',   -- {"0": true}
  decisao       jsonb,                         -- {v, nota, at} ou null
  log           jsonb not null default '[]',   -- [{at, ev}]
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists leitor_edital_owner_idx on public.leitor_edital (owner_id, criado_em desc);

-- texto extraído, uma linha por página (n global entre os arquivos)
create table if not exists public.leitor_edital_pagina (
  edital_id text not null references public.leitor_edital (id) on delete cascade,
  n         int not null,
  arquivo   text not null,
  texto     text not null,
  primary key (edital_id, n)
);

-- conversa com o agente
create table if not exists public.leitor_edital_mensagem (
  id        uuid primary key default gen_random_uuid(),
  edital_id text not null references public.leitor_edital (id) on delete cascade,
  role      text not null check (role in ('user', 'assistant')),
  texto     text not null,
  criado_em timestamptz not null default now()
);
create index if not exists leitor_edital_msg_idx on public.leitor_edital_mensagem (edital_id, criado_em);

-- perfil da empresa (alimenta o score de aderência)
create table if not exists public.leitor_edital_perfil (
  owner_id      uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  texto         text not null default '',
  atualizado_em timestamptz not null default now()
);

alter table public.leitor_edital enable row level security;
alter table public.leitor_edital_pagina enable row level security;
alter table public.leitor_edital_mensagem enable row level security;
alter table public.leitor_edital_perfil enable row level security;

drop policy if exists "leitor: dono" on public.leitor_edital;
create policy "leitor: dono" on public.leitor_edital for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "leitor: paginas do dono" on public.leitor_edital_pagina;
create policy "leitor: paginas do dono" on public.leitor_edital_pagina for all to authenticated
  using (exists (select 1 from public.leitor_edital e where e.id = edital_id and e.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.leitor_edital e where e.id = edital_id and e.owner_id = (select auth.uid())));

drop policy if exists "leitor: mensagens do dono" on public.leitor_edital_mensagem;
create policy "leitor: mensagens do dono" on public.leitor_edital_mensagem for all to authenticated
  using (exists (select 1 from public.leitor_edital e where e.id = edital_id and e.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.leitor_edital e where e.id = edital_id and e.owner_id = (select auth.uid())));

drop policy if exists "leitor: perfil do dono" on public.leitor_edital_perfil;
create policy "leitor: perfil do dono" on public.leitor_edital_perfil for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on public.leitor_edital, public.leitor_edital_pagina, public.leitor_edital_mensagem, public.leitor_edital_perfil from anon;
grant select, insert, update, delete on public.leitor_edital, public.leitor_edital_pagina, public.leitor_edital_mensagem, public.leitor_edital_perfil to authenticated;

-- PDFs originais: bucket privado; cada pessoa só usa a pasta com o próprio id (<uid>/arquivo.pdf)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('leitor-edital', 'leitor-edital', false, 33554432, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "leitor-edital: ler os seus" on storage.objects;
create policy "leitor-edital: ler os seus" on storage.objects for select to authenticated
  using (bucket_id = 'leitor-edital' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "leitor-edital: enviar os seus" on storage.objects;
create policy "leitor-edital: enviar os seus" on storage.objects for insert to authenticated
  with check (bucket_id = 'leitor-edital' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "leitor-edital: apagar os seus" on storage.objects;
create policy "leitor-edital: apagar os seus" on storage.objects for delete to authenticated
  using (bucket_id = 'leitor-edital' and (storage.foldername(name))[1] = (select auth.uid())::text);
