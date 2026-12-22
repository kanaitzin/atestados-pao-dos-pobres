import { hojeEmPortoAlegre, somarDias } from "./regras";
import { periodoNoNome } from "./nome-arquivo";

/**
 * Relatório mensal por empresa. As contas ficam aqui, sem banco e sem tela, para dar para testar:
 *  - entram só os documentos aceitos (retirados ou não);
 *  - contam os dias corridos que caem dentro do mês;
 *  - um dia coberto por dois documentos do mesmo aprendiz conta uma vez só.
 */
export type EnvioDoMes = {
  id: string; protocolo: string; status: string; no_prazo: boolean; data_inicio: string; data_fim: string;
  tipo: string; descricao_outros: string | null;
  aprendiz_id: string; nome: string; turma: string | null; empresa_id: string | null; empresa: string | null;
};

export type DocumentoDoMes = Pick<EnvioDoMes, "id" | "protocolo" | "no_prazo" | "data_inicio" | "data_fim"> & {
  tipo: string;
  /** Dias deste documento que caem no mês. */
  dias: number;
  /** Começa antes ou termina depois do mês. */
  parcial: boolean;
};
export type AprendizDoMes = { id: string; nome: string; turma: string | null; documentos: DocumentoDoMes[]; dias: number; foraDoPrazo: number };
export type EmpresaDoMes = { chave: string; nome: string; aprendizes: AprendizDoMes[]; documentos: number; dias: number; foraDoPrazo: number };

/** Endereço de quem não tinha empresa quando enviou. */
export const SEM_EMPRESA = "sem";

export const mesValido = (v: unknown): v is string => typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
export const mesAtual = () => hojeEmPortoAlegre().slice(0, 7);
export const mesAnterior = (mes: string) => somarDias(`${mes}-01`, -1).slice(0, 7);
export const limitesDoMes = (mes: string) => ({ de: `${mes}-01`, ate: somarDias(`${somarDias(`${mes}-01`, 32).slice(0, 7)}-01`, -1) });
/** "novembro de 2026" */
export const nomeDoMes = (mes: string) => periodoNoNome(limitesDoMes(mes).de, limitesDoMes(mes).ate)!;

/** Do mês atual para trás, até o primeiro que tem documento. O mês escolhido entra sempre. */
export function mesesParaEscolher(primeiro: string | null, escolhido: string, atual = mesAtual()) {
  const meses: string[] = [];
  for (let m = atual; meses.length < 36 && (m === atual || (primeiro !== null && m >= primeiro)); m = mesAnterior(m)) meses.push(m);
  if (!meses.includes(escolhido)) meses.push(escolhido);
  return meses.sort().reverse();
}

const NOMES = new Intl.Collator("pt-BR", { sensitivity: "base" });

export function apurarMes(envios: EnvioDoMes[], mes: string): EmpresaDoMes[] {
  const { de, ate } = limitesDoMes(mes);
  const empresas = new Map<string, { nome: string; aprendizes: Map<string, AprendizDoMes & { datas: Set<string> }> }>();
  const doMes = envios.filter((e) => e.status === "aceito" && e.data_fim >= de && e.data_inicio <= ate)
    .sort((a, b) => a.data_inicio.localeCompare(b.data_inicio) || a.protocolo.localeCompare(b.protocolo));
  for (const e of doMes) {
    const chave = e.empresa_id ?? SEM_EMPRESA;
    const empresa = empresas.get(chave) ?? { nome: e.empresa ?? "Sem empresa", aprendizes: new Map() };
    empresas.set(chave, empresa);
    const a = empresa.aprendizes.get(e.aprendiz_id) ?? { id: e.aprendiz_id, nome: e.nome, turma: null, documentos: [], dias: 0, foraDoPrazo: 0, datas: new Set<string>() };
    empresa.aprendizes.set(e.aprendiz_id, a);
    const inicio = e.data_inicio < de ? de : e.data_inicio, fim = e.data_fim > ate ? ate : e.data_fim;
    let dias = 0;
    for (let d = inicio; d <= fim; d = somarDias(d, 1)) { a.datas.add(d); dias++; }
    a.turma = e.turma ?? a.turma; // a do documento mais recente
    if (!e.no_prazo) a.foraDoPrazo++;
    a.documentos.push({
      id: e.id, protocolo: e.protocolo, no_prazo: e.no_prazo, data_inicio: e.data_inicio, data_fim: e.data_fim,
      tipo: e.descricao_outros ? `Outros: ${e.descricao_outros}` : e.tipo, dias, parcial: inicio !== e.data_inicio || fim !== e.data_fim,
    });
  }
  return [...empresas].map(([chave, { nome, aprendizes }]) => {
    const lista = [...aprendizes.values()].map(({ datas, ...a }) => ({ ...a, dias: datas.size })).sort((a, b) => NOMES.compare(a.nome, b.nome));
    return { chave, nome, aprendizes: lista, ...somar(lista.map((a) => ({ ...a, documentos: a.documentos.length }))) };
  }).sort((a, b) => Number(a.chave === SEM_EMPRESA) - Number(b.chave === SEM_EMPRESA) || NOMES.compare(a.nome, b.nome));
}

type Somavel = { documentos: number; dias: number; foraDoPrazo: number };
const somar = (l: Somavel[]) => l.reduce((s, x) => ({ documentos: s.documentos + x.documentos, dias: s.dias + x.dias, foraDoPrazo: s.foraDoPrazo + x.foraDoPrazo }), { documentos: 0, dias: 0, foraDoPrazo: 0 });

export const totais = (empresas: EmpresaDoMes[]) => ({ aprendizes: empresas.reduce((s, e) => s + e.aprendizes.length, 0), ...somar(empresas) });

/** Documentos do mês que ainda não entram na conta: esperando a secretaria ou uma correção do aprendiz. */
export const pendentesDoMes = (envios: EnvioDoMes[], chave?: string) => {
  const l = chave ? envios.filter((e) => (e.empresa_id ?? SEM_EMPRESA) === chave) : envios;
  return { triagem: l.filter((e) => e.status === "enviado").length, correcao: l.filter((e) => e.status === "correcao").length };
};
