-- Defesa em profundidade: o Supabase expõe uma API pública (PostgREST) com a chave anon.
-- Todo acesso deste sistema passa pelo servidor (conexão direta / service role), que ignora RLS.
-- Com RLS ligado e nenhuma política, a API pública não lê nem grava nada.
alter table cursos enable row level security;
alter table empresas enable row level security;
alter table turmas enable row level security;
alter table aprendizes enable row level security;
alter table matriculas enable row level security;
alter table contratos enable row level security;
alter table tipos_documento enable row level security;
alter table usuarios_equipe enable row level security;
alter table envios enable row level security;
alter table arquivos enable row level security;
alter table eventos enable row level security;
alter table log_acesso enable row level security;
alter table uploads enable row level security;
