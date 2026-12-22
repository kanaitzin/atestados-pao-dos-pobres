-- Outras declarações além da de matrícula, e a anulação de uma emitida por engano.
-- Pode rodar mais de uma vez.
alter table declaracoes add column if not exists tipo text not null default 'matricula' check (tipo in ('matricula', 'comparecimento', 'faltas'));
alter table declaracoes add column if not exists anulada_em timestamptz;
alter table declaracoes add column if not exists anulada_por uuid references usuarios_equipe(id);
