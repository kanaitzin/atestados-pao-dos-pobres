-- Dados iniciais de PRODUÇÃO: cursos, turmas e tipos de documento.
-- Rode uma vez no SQL Editor do Supabase, depois das migrations.
-- Pode rodar de novo sem duplicar nada. Empresas, aprendizes e equipe entram pelas telas.

-- Cursos do "Guia Captação Novas Empresas Aprendizagem" (15 profissionalizantes + 1 de qualificação)
insert into cursos (nome, sigla) values
  ('Assistente Administrativo', 'ADM'),
  ('Suporte em TI', 'TI'),
  ('Desenvolvimento Web', 'WEB'),
  ('Vendas e Atendimento', 'VEN'),
  ('Telemarketing', 'TEL'),
  ('Gastronomia', 'GAS'),
  ('Auxiliar de Cozinha', 'COZ'),
  ('Mecânica Automotiva', 'MEC'),
  ('Climatização e Refrigeração', 'CLI'),
  ('Eletromecânica de Elevadores', 'ELE'),
  ('Projetista de Móveis', 'MOV'),
  ('Corte, Costura e Modelagem Sustentável', 'COS'),
  ('Assistente de Cabeleireiro', 'CAB'),
  ('Gestão Ambiental', 'AMB'),
  ('Desporto Esportivo', 'DES'),
  ('Orquestra Jovem RS', 'ORQ')
on conflict do nothing;

-- Turmas do ciclo 2026: todo curso tem manhã e tarde.
-- Suporte em TI tem 4 turmas por turno (TI 1, TI 2, TI 3 e Canoas): 8 ao todo.
-- Desative pela tela Cadastros > Turmas as que não abrirem neste ciclo.
insert into turmas (curso_id, turno, ciclo, nome)
select c.id, t.turno, '2026', g.grupo || ' · ' || case t.turno when 'manha' then 'manhã' else 'tarde' end
  from cursos c
  cross join lateral (
    select unnest(case when c.sigla = 'TI'
                       then array['Suporte TI 1', 'Suporte TI 2', 'Suporte TI 3', 'Suporte TI Canoas']
                       else array[c.nome] end) as grupo
  ) g
  cross join (values ('manha'), ('tarde')) as t(turno)
on conflict (nome) do nothing;

-- Tipos de documento que o aprendiz escolhe ao enviar
insert into tipos_documento (nome, exige_descricao, ordem) values
  ('Atestado médico', false, 0),
  ('Declaração de comparecimento', false, 1),
  ('Escolar', false, 2),
  ('Comprovante de vacinação', false, 3),
  ('Serviço militar', false, 4),
  ('Audiência / Justiça', false, 5),
  ('Outros', true, 6)
on conflict (nome) do nothing;
