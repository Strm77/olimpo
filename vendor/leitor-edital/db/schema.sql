-- Leitor de Edital · schema PostgreSQL (14+)
-- Implemente a interface `Repositorio` (src/server/store.ts) sobre estas tabelas.
-- owner_id = id do usuário do Olimpo. Troque por org_id se as análises forem da organização.

CREATE TABLE IF NOT EXISTS leitor_edital (
  id            uuid PRIMARY KEY,
  owner_id      text        NOT NULL,
  nome          varchar(120) NOT NULL,
  nota          text        NOT NULL DEFAULT '',
  status        text        NOT NULL CHECK (status IN ('analisando','pronto','erro')),
  erro          text,
  progresso     jsonb,                        -- {"a":["run","..."],"b":[...],"c":[...]} durante a análise
  n_paginas     int         NOT NULL,
  parcial       boolean     NOT NULL DEFAULT false,
  arquivos      jsonb       NOT NULL DEFAULT '[]',   -- [{name,pages,pdfKey}]
  analise       jsonb       NOT NULL DEFAULT '{}',   -- {a:AnaliseA,b:AnaliseB,c:AnaliseC}
  marcacoes     jsonb       NOT NULL DEFAULT '{}',   -- marks: {"hab.juridica.0":"ok"}
  checklist     jsonb       NOT NULL DEFAULT '{}',   -- check: {"0":true}
  decisao       jsonb,                              -- {v,nota,at} ou null
  log           jsonb       NOT NULL DEFAULT '[]',   -- [{at,ev}] (máx. 200)
  -- colunas derivadas para listar/filtrar/ordenar sem abrir o JSON
  sessao_data   date GENERATED ALWAYS AS (NULLIF(analise #>> '{a,resumo,sessaoData}', '')::date) STORED,
  decisao_v     text GENERATED ALWAYS AS (decisao ->> 'v') STORED,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leitor_edital_owner_idx  ON leitor_edital (owner_id, criado_em DESC);
CREATE INDEX IF NOT EXISTS leitor_edital_sessao_idx ON leitor_edital (owner_id, sessao_data);

-- Texto extraído, uma linha por página (n global entre os arquivos)
CREATE TABLE IF NOT EXISTS leitor_edital_pagina (
  edital_id uuid NOT NULL REFERENCES leitor_edital(id) ON DELETE CASCADE,
  n         int  NOT NULL,
  arquivo   text NOT NULL,
  texto     text NOT NULL,
  PRIMARY KEY (edital_id, n)
);

-- Conversa com o agente
CREATE TABLE IF NOT EXISTS leitor_edital_mensagem (
  id        uuid PRIMARY KEY,
  edital_id uuid NOT NULL REFERENCES leitor_edital(id) ON DELETE CASCADE,
  role      text NOT NULL CHECK (role IN ('user','assistant')),
  texto     text NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leitor_edital_msg_idx ON leitor_edital_mensagem (edital_id, criado_em);

-- Perfil da empresa (alimenta o score de aderência)
CREATE TABLE IF NOT EXISTS leitor_edital_perfil (
  owner_id      text PRIMARY KEY,
  texto         text NOT NULL DEFAULT '',
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- PDFs originais: guardar no storage de objetos do Olimpo (S3/GCS/disco) com a chave em arquivos[].pdfKey.
-- Exclusão: DELETE em leitor_edital apaga páginas e mensagens (CASCADE); apague os objetos do storage na mesma operação.
