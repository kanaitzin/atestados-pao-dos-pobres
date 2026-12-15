-- Upload direto: o celular sobe o arquivo para o Storage com uma URL assinada,
-- e só depois manda os dados do envio (JSON pequeno, dentro do limite da Vercel).

create table if not exists uploads (
  id uuid primary key default gen_random_uuid(),
  aprendiz_id uuid not null references aprendizes(id),
  storage_path text not null unique,
  nome_original text not null,
  tamanho_declarado int not null,
  recebido boolean not null default false,   -- driver local: o PUT chegou
  usado_em timestamptz,                      -- preenchido quando vira arquivo de um envio
  criado_em timestamptz not null default now()
);
create index if not exists uploads_aprendiz_idx on uploads(aprendiz_id, criado_em);
