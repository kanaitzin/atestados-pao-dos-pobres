/** Seções de Cadastros: usadas no menu lateral e no título de cada página. */
export type Secao = { seg: string; rotulo: string; descricao: string };

export const CADASTROS: Secao[] = [
  { seg: "aprendizes", rotulo: "Aprendizes", descricao: "Quem pode enviar documentos pelo portal." },
  { seg: "turmas", rotulo: "Turmas", descricao: "Turmas de cada curso, com turno." },
  { seg: "empresas", rotulo: "Empresas", descricao: "Empresas parceiras dos aprendizes." },
  { seg: "cursos", rotulo: "Cursos", descricao: "Cursos oferecidos pelo programa." },
  { seg: "tipos", rotulo: "Tipos de documento", descricao: "Opções que o aprendiz escolhe ao enviar." },
  { seg: "importar", rotulo: "Importar planilha", descricao: "Cadastro de vários aprendizes de uma vez." },
];

export const ADMINISTRACAO: Secao[] = [
  { seg: "equipe", rotulo: "Equipe", descricao: "Quem acessa o painel e com qual permissão." },
  { seg: "auditoria", rotulo: "Auditoria", descricao: "Registro do que foi feito e aberto no sistema." },
  { seg: "retencao", rotulo: "Retenção", descricao: "Por quanto tempo os arquivos ficam guardados." },
];
