// Declaração de matrícula: regras e textos puros (sem banco e sem arquivo), fáceis de testar.
import { TURNOS, formatarData } from "./regras";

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
const foraDoPdf = (t: string) => /[^\x20-\x7E\xA0-\xFF‘’“”–—]/.test(t);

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

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const dataPorExtenso = (iso: string) => { const [a, m, d] = iso.split("-").map(Number); return `${d === 1 ? "1º" : d} de ${MESES[m - 1]} de ${a}`; };

/** Sem 0, O, 1, I e L, que se confundem no papel. */
export const LETRAS_DO_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** O que a pessoa digitou, no formato guardado ("abcde fghjk" vira "ABCDE-FGHJK"); null se não pode ser um código. */
export function normalizarCodigo(v: string): string | null {
  const c = v.toUpperCase().replace(/[\s-]/g, "");
  return c.length === 10 && [...c].every((l) => LETRAS_DO_CODIGO.includes(l)) ? `${c.slice(0, 5)}-${c.slice(5)}` : null;
}
