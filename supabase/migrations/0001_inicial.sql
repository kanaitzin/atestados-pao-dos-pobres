-- Portal de Atestados · Jovem Aprendiz · Fundação Pão dos Pobres
-- Migration inicial. Roda igual no PGlite (dev) e no Supabase/Postgres (produção).

create table if not exists cursos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  sigla text not null unique,
  ativo boolean not null default true
);

create table if not exists empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true
);

create table if not exists turmas (
  id uuid primary key default gen_random_uuid(),
  curso_id uuid not null references cursos(id),
  empresa_id uuid references empresas(id),           -- nulo quando a turma não é dedicada a uma empresa
  turno text not null check (turno in ('manha', 'tarde', 'noite')),
  ciclo text not null,                               -- ex.: 2026
  nome text not null unique,                         -- nome de exibição, ex.: "ADM Hospital Modelo · manhã"
  ativa boolean not null default true
);

create table if not exists aprendizes (
  id uuid primary key default gen_random_uuid(),
  nome_completo text not null,
  nome_social text,
  cpf char(11) not null unique,                      -- só dígitos
  data_nascimento date not null,
  email text,
  telefone text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists matriculas (
  id uuid primary key default gen_random_uuid(),
  aprendiz_id uuid not null references aprendizes(id),
  turma_id uuid not null references turmas(id),
  data_inicio date not null,
  data_fim date
);
create index if not exists matriculas_aprendiz_idx on matriculas(aprendiz_id);

create table if not exists contratos (
  id uuid primary key default gen_random_uuid(),
  aprendiz_id uuid not null references aprendizes(id),
  empresa_id uuid not null references empresas(id),
  data_inicio date not null,
  data_fim date
);
create index if not exists contratos_aprendiz_idx on contratos(aprendiz_id);

create table if not exists tipos_documento (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  exige_descricao boolean not null default false,
  ordem int not null default 0,
  ativo boolean not null default true
);

create table if not exists usuarios_equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null unique,
  senha_hash text not null,
  papel text not null check (papel in ('secretaria', 'admin')),
  ativo boolean not null default true
);

create sequence if not exists envios_protocolo_seq;

create table if not exists envios (
  id uuid primary key default gen_random_uuid(),
  protocolo text not null unique,
  aprendiz_id uuid not null references aprendizes(id),
  turma_id uuid references turmas(id),               -- turma no momento do envio
  empresa_id uuid references empresas(id),           -- empresa no momento do envio
  tipo_id uuid not null references tipos_documento(id),
  descricao_outros text,
  data_inicio date not null,
  data_fim date not null,
  observacao text,
  prazo_limite date not null,                        -- data do atestado + 2 dias (regra das 48h)
  no_prazo boolean not null,
  status text not null default 'enviado'
    check (status in ('enviado', 'correcao', 'recusado', 'aceito')),
  motivo_status text,
  triado_por uuid references usuarios_equipe(id),
  triado_em timestamptz,
  retirado_por uuid references usuarios_equipe(id),  -- preenchido = está no Arquivo
  retirado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (data_fim >= data_inicio)
);
create index if not exists envios_status_idx on envios(status, retirado_em);
create index if not exists envios_aprendiz_idx on envios(aprendiz_id);
create index if not exists envios_periodo_idx on envios(data_inicio, data_fim);

create table if not exists arquivos (
  id uuid primary key default gen_random_uuid(),
  envio_id uuid not null references envios(id) on delete cascade,
  nome_original text not null,
  mime text not null,
  tamanho int not null,
  sha256 char(64) not null,
  storage_path text not null unique,
  versao int not null default 1,                     -- 2, 3… quando o aprendiz reenvia após correção
  criado_em timestamptz not null default now()
);
create index if not exists arquivos_envio_idx on arquivos(envio_id);
create index if not exists arquivos_sha_idx on arquivos(sha256);

create table if not exists eventos (
  id uuid primary key default gen_random_uuid(),
  envio_id uuid not null references envios(id) on delete cascade,
  tipo text not null,                                -- enviado, reenviado, aceito, correcao, recusado, retirado, devolvido
  motivo text,
  usuario_id uuid references usuarios_equipe(id),    -- nulo = ação do aprendiz
  em timestamptz not null default now()
);
create index if not exists eventos_envio_idx on eventos(envio_id);

create table if not exists log_acesso (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references usuarios_equipe(id),
  aprendiz_id uuid references aprendizes(id),
  arquivo_id uuid references arquivos(id) on delete set null,
  acao text not null,                                -- visualizar, baixar_zip
  em timestamptz not null default now()
);
