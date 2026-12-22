-- Índices para as ligações que ainda não tinham: listas por turma e empresa, retenção e registro de acessos.
-- Sem o índice em log_acesso, apagar cada arquivo na retenção percorria o registro inteiro.
create index if not exists envios_turma_idx on envios(turma_id);
create index if not exists envios_empresa_idx on envios(empresa_id);
create index if not exists envios_criado_idx on envios(criado_em);
create index if not exists matriculas_turma_idx on matriculas(turma_id);
create index if not exists contratos_empresa_idx on contratos(empresa_id);
create index if not exists log_acesso_arquivo_idx on log_acesso(arquivo_id, em desc);
create index if not exists uploads_pendentes_idx on uploads(criado_em) where usado_em is null;

-- Turma e empresa de hoje de cada aprendiz, num lugar só. "Hoje" é o dia em Porto Alegre:
-- o banco trabalha em UTC, e depois das 21h o current_date dele já é o dia seguinte.
-- security_invoker: a visão respeita o RLS das tabelas e não abre nada pela API pública do Supabase.
create or replace view vinculos_atuais with (security_invoker = true) as
select a.id as aprendiz_id,
       (select m.turma_id from matriculas m
         where m.aprendiz_id = a.id and (m.data_fim is null or m.data_fim >= (now() at time zone 'America/Sao_Paulo')::date)
         order by m.data_inicio desc limit 1) as turma_id,
       (select c.empresa_id from contratos c
         where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= (now() at time zone 'America/Sao_Paulo')::date)
         order by c.data_inicio desc limit 1) as empresa_id
  from aprendizes a;
