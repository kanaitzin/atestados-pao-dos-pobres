-- Pedidos do aprendiz à secretaria: o que o sistema ainda não gera sozinho (certificado, frequência, outro).
-- Pode rodar mais de uma vez.
create table if not exists pedidos (
  id uuid primary key default gen_random_uuid(),
  aprendiz_id uuid not null references aprendizes(id),
  tipo text not null check (tipo in ('comparecimento', 'frequencia', 'certificado', 'empresa', 'cadastro', 'outro')),
  detalhe text check (length(detalhe) <= 500),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'andamento', 'pronto', 'recusado', 'cancelado')),
  resposta text check (length(resposta) <= 500),
  respondido_por uuid references usuarios_equipe(id),
  respondido_em timestamptz,
  visto_em timestamptz,                               -- quando o aprendiz abriu a resposta
  criado_em timestamptz not null default now()
);
create index if not exists pedidos_aprendiz_idx on pedidos(aprendiz_id, criado_em);
create index if not exists pedidos_situacao_idx on pedidos(situacao, criado_em);
alter table pedidos enable row level security;
