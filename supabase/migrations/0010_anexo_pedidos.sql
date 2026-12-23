-- Documento que a secretaria manda junto com a resposta de um pedido. Pode rodar mais de uma vez.
alter table pedidos add column if not exists anexo_path text;
alter table pedidos add column if not exists anexo_nome text check (length(anexo_nome) <= 120);
alter table pedidos add column if not exists anexo_mime text;
-- Quem baixou o anexo fica no mesmo registro de acesso dos atestados.
alter table log_acesso add column if not exists pedido_id uuid references pedidos(id) on delete set null;
create index if not exists log_acesso_pedido_idx on log_acesso(pedido_id) where pedido_id is not null;
