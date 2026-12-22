-- Assinatura eletrônica das declarações, por quem a administradora autorizar (a coordenação da aprendizagem).
-- Pode rodar mais de uma vez.
-- assina_como: o cargo que sai na folha. Nulo = não assina.
alter table usuarios_equipe add column if not exists assina_como text check (length(assina_como) between 3 and 60);
alter table declaracoes add column if not exists assinatura_pedida_em timestamptz;
alter table declaracoes add column if not exists assinada_em timestamptz;
alter table declaracoes add column if not exists assinada_por uuid references usuarios_equipe(id);
-- Nome e cargo do dia: a folha antiga não muda se o cadastro mudar.
alter table declaracoes add column if not exists assinante_nome text;
alter table declaracoes add column if not exists assinante_cargo text;
create index if not exists declaracoes_a_assinar_idx on declaracoes(assinatura_pedida_em) where assinada_em is null and anulada_em is null;
