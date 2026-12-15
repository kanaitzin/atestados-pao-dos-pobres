-- Login com Google: a senha passa a ser opcional (quem entra só pelo Google não tem senha).
alter table usuarios_equipe alter column senha_hash drop not null;
alter table usuarios_equipe add column if not exists ultimo_acesso timestamptz;

-- Limite de tentativas de login guardado no banco (vale para todas as instâncias do servidor).
create table if not exists tentativas_login (
  id bigint generated always as identity primary key,
  chave text not null,
  em timestamptz not null default now()
);
create index if not exists tentativas_login_idx on tentativas_login(chave, em);

-- Auditoria: quem mudou o quê nos cadastros, com o antes e o depois.
create table if not exists auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid references usuarios_equipe(id),
  entidade text not null,        -- aprendiz, turma, empresa, curso, tipo, equipe, importacao, expurgo
  entidade_id uuid,
  acao text not null,            -- criar, alterar, importar, expurgar
  antes jsonb,
  depois jsonb,
  em timestamptz not null default now()
);
create index if not exists auditoria_entidade_idx on auditoria(entidade, entidade_id, em desc);
create index if not exists auditoria_em_idx on auditoria(em desc);

-- Retenção (LGPD): quando os arquivos de um envio são apagados, o registro mínimo fica.
alter table envios add column if not exists expurgado_em timestamptz;

alter table tentativas_login enable row level security;
alter table auditoria enable row level security;
