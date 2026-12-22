// Declarações para o aprendiz (matrícula, comparecimento e faltas justificadas): regras e textos puros, fáceis de testar.
import { TURNOS, dataValida, diasEntre, formatarData, plural, somarDias } from "./regras";

export const DIAS_SEMANA: [string, string][] = [["1", "segunda"], ["2", "terça"], ["3", "quarta"], ["4", "quinta"], ["5", "sexta"], ["6", "sábado"]];

/** ["3", "1", "1"] vira "1,3". Nenhum dia vira null; dia que não existe também. */
export function normalizarDias(dias: string[]): string | null {
  const certos = DIAS_SEMANA.map(([n]) => n).filter((n) => dias.includes(n));
  return certos.length ? certos.join(",") : null;
}

/** "A", "A e B", "A, B e C". */
const juntar = (l: string[]) => (l.length < 2 ? l[0] ?? "" : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/** "1,3" vira "segunda e quarta". */
export const diasPorExtenso = (dias: string) => juntar(DIAS_SEMANA.filter(([n]) => dias.split(",").includes(n)).map(([, nome]) => nome));

const hora = (h: string) => { const [a, b] = h.split(":"); return `${Number(a)}h${b === "00" ? "" : b}`; };
/** "08:00" e "11:30" viram "8h às 11h30". */
export const horarioPorExtenso = (inicio: string, fim: string) => `${hora(inicio)} às ${hora(fim)}`;

export const horaValida = (h: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

/** Confere dias e horário do formulário da turma: ou vêm os três, ou nenhum. */
export function validarHorario(dias: string | null, inicio: string, fim: string): string | null {
  if (!dias && !inicio && !fim) return null;
  if (!dias || !horaValida(inicio) || !horaValida(fim)) return "Preencha os dias, a hora em que começa e a hora em que termina, ou deixe os três em branco.";
  return fim <= inicio ? "A hora em que termina precisa ser depois da hora em que começa." : null;
}

export type Matricula = {
  nome: string; cpf: string; curso: string | null; turno: string | null; dias: string | null; hora_inicio: string | null; hora_fim: string | null;
  /** Início na turma atual. */
  inicio: string | null;
};
/** O que fica guardado e aparece no papel. */
export type DadosDeclaracao = { nome: string; cpf: string; curso: string; turno: string; dias: string; horario: string; inicio: string };

/** Letras que o PDF não imprime sairiam como "?" num documento oficial. */
export const foraDoPdf = (t: string) => /[^\x20-\x7E\xA0-\xFF‘’“”–—]/.test(t);

/** Os dados da declaração, ou o motivo de ela não poder sair ainda. */
export function montarDeclaracao(m: Matricula | undefined, hoje: string): { dados: DadosDeclaracao } | { falta: "turma" | "comeco" | "horario" | "letra" } {
  if (!m?.curso || !m.inicio || !m.turno) return { falta: "turma" };
  if (m.inicio > hoje) return { falta: "comeco" };
  if (!m.dias || !m.hora_inicio || !m.hora_fim) return { falta: "horario" };
  const nome = m.nome.normalize("NFC"), curso = m.curso.normalize("NFC");
  if (foraDoPdf(nome) || foraDoPdf(curso)) return { falta: "letra" };
  return { dados: { nome, cpf: m.cpf, curso, turno: TURNOS[m.turno] ?? m.turno, dias: diasPorExtenso(m.dias), horario: horarioPorExtenso(m.hora_inicio, m.hora_fim), inicio: m.inicio } };
}

export const FALTA = {
  aprendiz: {
    turma: "Você não tem turma em andamento. Se isso estiver errado, fale com a secretaria.",
    comeco: "Sua turma ainda não começou. A declaração fica disponível no primeiro dia.",
    horario: "A secretaria ainda não informou os dias e o horário da sua turma. Avise a secretaria e tente de novo depois.",
    letra: "Não conseguimos escrever o seu nome neste documento. Fale com a secretaria.",
  },
  equipe: {
    turma: "Não há turma em andamento para este cadastro.",
    comeco: "A turma ainda não começou. A declaração fica disponível no primeiro dia.",
    horario: "Faltam os dias e o horário da turma. Preencha em Cadastros, Turmas.",
    letra: "O nome ou o curso tem uma letra que o PDF não imprime. Confira o cadastro.",
  },
} as const;

/** Linhas do quadro da declaração, na ordem do papel. */
export const linhasDaDeclaracao = (d: DadosDeclaracao): [string, string][] => [
  ["Curso", d.curso], ["Turno", d.turno], ["Dias", d.dias], ["Horário", d.horario], ["Na turma desde", formatarData(d.inicio)],
];

// ---------- Comparecimento ----------
export const ATIVIDADES = ["Aula do curso", "Reunião", "Entrevista"] as const;
export type DadosComparecimento = { nome: string; cpf: string; curso: string | null; dia: string; horario: string; atividade: string };
export type PedidoComparecimento = { dia?: unknown; inicio?: unknown; fim?: unknown; atividade?: unknown };

/** Confere o que a secretaria digitou. A atividade é uma da lista ou um texto curto. */
export function montarComparecimento(quem: { nome: string; cpf: string; curso: string | null }, p: PedidoComparecimento, hoje: string): { dados: DadosComparecimento } | { erro: string } {
  const [inicio, fim] = [String(p.inicio ?? ""), String(p.fim ?? "")];
  const atividade = String(p.atividade ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (!dataValida(p.dia)) return { erro: "Informe o dia." };
  if (p.dia > hoje) return { erro: "O dia ainda não chegou. A declaração é de quem já compareceu." };
  if (p.dia < somarDias(hoje, -730)) return { erro: "O dia é de mais de dois anos atrás. Confira o ano." };
  if (!horaValida(inicio) || !horaValida(fim)) return { erro: "Informe a hora de chegada e a de saída." };
  if (fim <= inicio) return { erro: "A hora de saída precisa ser depois da hora de chegada." };
  if (atividade.length < 3 || atividade.length > 80) return { erro: "Escreva a atividade, com até 80 letras." };
  if (foraDoPdf(atividade)) return { erro: "A atividade tem um símbolo que o PDF não imprime. Use só letras, números e pontuação." };
  const nome = quem.nome.normalize("NFC");
  if (foraDoPdf(nome)) return { erro: FALTA.equipe.letra };
  return { dados: { nome, cpf: quem.cpf, curso: quem.curso, dia: p.dia, horario: horarioPorExtenso(inicio, fim), atividade } };
}

// ---------- Faltas justificadas ----------
export type Ausencia = { protocolo: string; data_inicio: string; data_fim: string };
export type DadosFaltas = { nome: string; cpf: string; curso: string | null; de: string; ate: string; total: number; periodos: { de: string; ate: string; protocolo: string }[] };

export function validarIntervalo(de: unknown, ate: unknown): string | null {
  if (!dataValida(de) || !dataValida(ate)) return "Informe as duas datas do período.";
  if (ate < de) return "A segunda data não pode ser antes da primeira.";
  return diasEntre(de, ate) > 732 ? "Escolha um período de até dois anos." : null;
}

/** Só os dias dentro do período. Um dia com dois documentos conta uma vez no total. O motivo nunca entra. */
export function montarFaltas(quem: { nome: string; cpf: string; curso: string | null }, ausencias: Ausencia[], de: string, ate: string): { dados: DadosFaltas } | { erro: string } {
  const nome = quem.nome.normalize("NFC");
  if (foraDoPdf(nome)) return { erro: FALTA.aprendiz.letra };
  const dias = new Set<string>();
  const periodos = ausencias
    .filter((a) => a.data_inicio <= ate && a.data_fim >= de)
    .map((a) => ({ de: a.data_inicio < de ? de : a.data_inicio, ate: a.data_fim > ate ? ate : a.data_fim, protocolo: a.protocolo }))
    .sort((a, b) => a.de.localeCompare(b.de) || a.protocolo.localeCompare(b.protocolo));
  for (const p of periodos) for (let d = p.de; d <= p.ate; d = somarDias(d, 1)) dias.add(d);
  if (!periodos.length) return { erro: "Não há falta justificada nesse período. Só entram os documentos que a secretaria já aceitou." };
  return { dados: { nome, cpf: quem.cpf, curso: quem.curso, de, ate, total: dias.size, periodos } };
}

// ---------- Assinatura ----------
export type Assinatura = { nome: string; cargo: string; em: Date };
/** Nome na linha para assinar à mão, enquanto a folha não tem a assinatura eletrônica. */
export const RESPONSAVEL = { nome: "Lisiane Botelho", cargo: "Coordenadora da Aprendizagem" };

/** "22/12/2026 às 10h32", no horário de Porto Alegre. */
export function quandoAssinou(em: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(em)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} às ${p.hour}h${p.minute}`;
}

// ---------- A folha, igual no PDF e na conferência ----------
export type Declaracao = { tipo: "matricula"; dados: DadosDeclaracao } | { tipo: "comparecimento"; dados: DadosComparecimento } | { tipo: "faltas"; dados: DadosFaltas };
export type TipoDeclaracao = Declaracao["tipo"];
export type Folha = { titulo: string; frase: string; linhas: [string, string][]; tabela?: { colunas: string[]; linhas: string[][]; nota: string } };

export const TITULOS: Record<TipoDeclaracao, string> = {
  matricula: "Declaração de matrícula", comparecimento: "Declaração de comparecimento", faltas: "Declaração de faltas justificadas",
};
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const periodo = (de: string, ate: string) => (de === ate ? formatarData(de) : `${formatarData(de)} a ${formatarData(ate)}`);

export function montarFolha(d: Declaracao): Folha {
  const titulo = TITULOS[d.tipo];
  const curso = (c: string | null): [string, string][] => (c ? [["Curso", c]] : []);
  if (d.tipo === "matricula") return { titulo, frase: "tem matrícula ativa no Programa Jovem Aprendiz da Fundação Pão dos Pobres, conforme os dados abaixo.", linhas: linhasDaDeclaracao(d.dados) };
  if (d.tipo === "comparecimento") {
    return {
      titulo, frase: "compareceu ao Programa Jovem Aprendiz da Fundação Pão dos Pobres, no dia e no horário abaixo.",
      linhas: [["Dia", `${formatarData(d.dados.dia)}, ${SEMANA[new Date(`${d.dados.dia}T00:00:00Z`).getUTCDay()]}`], ["Horário", d.dados.horario], ["Atividade", d.dados.atividade], ...curso(d.dados.curso)],
    };
  }
  return {
    titulo, frase: "entregou à secretaria do Programa Jovem Aprendiz da Fundação Pão dos Pobres documentos que justificam as ausências abaixo.",
    linhas: [...curso(d.dados.curso), ["Período", periodo(d.dados.de, d.dados.ate)], ["Total", plural(d.dados.total, "dia", "dias")]],
    tabela: {
      colunas: ["Ausência", "Dias", "Protocolo"],
      linhas: d.dados.periodos.map((p) => [periodo(p.de, p.ate), String(diasEntre(p.de, p.ate)), p.protocolo]),
      nota: "São dias corridos, com fim de semana. Um dia com dois documentos conta uma vez no total. O motivo das ausências é dado pessoal e não aparece aqui.",
    },
  };
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dataPorExtenso = (iso: string) => { const [a, m, d] = iso.split("-").map(Number); return `${d === 1 ? "1º" : d} de ${MESES[m - 1]} de ${a}`; };

/** Sem 0, O, 1, I e L, que se confundem no papel. */
export const LETRAS_DO_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** O que a pessoa digitou, no formato guardado ("abcde fghjk" vira "ABCDE-FGHJK"); null se não pode ser um código. */
export function normalizarCodigo(v: string): string | null {
  const c = v.toUpperCase().replace(/[\s-]/g, "");
  return c.length === 10 && [...c].every((l) => LETRAS_DO_CODIGO.includes(l)) ? `${c.slice(0, 5)}-${c.slice(5)}` : null;
}
