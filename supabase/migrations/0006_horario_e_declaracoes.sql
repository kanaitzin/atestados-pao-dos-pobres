-- Dias e horário da turma, e as declarações de matrícula emitidas.
-- Pode rodar mais de uma vez.

-- Dias: 1 = segunda … 6 = sábado, em ordem e separados por vírgula ("1,3"). Horas: "08:00".
alter table turmas add column if not exists dias text check (dias ~ '^[1-6](,[1-6])*$');
alter table turmas add column if not exists hora_inicio text check (hora_inicio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table turmas add column if not exists hora_fim text check (hora_fim ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

-- Cada declaração guarda o que dizia no dia: quem recebe confere pelo código, mesmo que o cadastro mude depois.
create table if not exists declaracoes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  aprendiz_id uuid not null references aprendizes(id),
  emitida_em date not null,
  emitida_por uuid references usuarios_equipe(id),   -- nulo = o próprio aprendiz
  dados jsonb not null,
  criado_em timestamptz not null default now()
);
create index if not exists declaracoes_aprendiz_idx on declaracoes(aprendiz_id, emitida_em);
alter table declaracoes enable row level security;
