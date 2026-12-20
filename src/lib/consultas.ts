import "server-only";
import { query } from "./db";

export type Visao = "triagem" | "retirada" | "arquivo" | "aprendiz";

export const VISOES: Record<Visao, { titulo: string; descricao: string; where: string; ordem: string; ordemRotulo: string }> = {
  triagem: {
    titulo: "Triagem",
    descricao: "Documentos novos esperando conferência. Os mais antigos aparecem primeiro.",
    where: "e.status = 'enviado'",
    ordem: "e.criado_em asc",
    ordemRotulo: "mais antigos primeiro",
  },
  retirada: {
    titulo: "Para retirar",
    descricao: "Documentos aceitos que ainda não foram baixados. Ao baixar, eles vão para o Arquivo.",
    where: "e.status = 'aceito' and e.retirado_em is null",
    ordem: "t.nome asc, a.nome_completo asc, e.data_inicio asc",
    ordemRotulo: "por turma e nome",
  },
  arquivo: {
    titulo: "Arquivo",
    descricao: "Documentos já retirados. Dá para baixar de novo ou devolver para a fila de retirada.",
    where: "e.retirado_em is not null",
    ordem: "e.retirado_em desc, a.nome_completo asc",
    ordemRotulo: "retirados mais recentes primeiro",
  },
  aprendiz: {
    titulo: "Com o aprendiz",
    descricao: "Documentos com correção pedida ou recusados. Quando o aprendiz reenviar, voltam para a Triagem.",
    where: "e.status in ('correcao', 'recusado')",
    ordem: "e.atualizado_em desc",
    ordemRotulo: "atualizados mais recentes primeiro",
  },
};

export type Filtros = {
  de?: string; ate?: string; curso?: string; turma?: string; turno?: string;
  empresa?: string; tipo?: string; prazo?: string; busca?: string;
  /** vazio = padrão da lista; veja ORDENS */
  ordem?: string;
};

/** Ordens que a equipe escolhe na tela. O texto vai também para os documentos. */
export const ORDENS: Record<string, string> = {
  antigos: "ordem cronológica pela data do atestado, mais antigos primeiro",
  recentes: "ordem cronológica pela data do atestado, mais recentes primeiro",
  nome: "ordem alfabética do nome do aprendiz",
  empresa_nome: "por empresa e, dentro de cada empresa, em ordem alfabética",
  empresa_data: "por empresa e, dentro de cada empresa, pela data do atestado",
};
/** Ordens que separam o documento em blocos por empresa. */
export const porEmpresa = (ordem?: string) => ordem === "empresa_nome" || ordem === "empresa_data";

const NOMES = new Intl.Collator("pt-BR", { sensitivity: "base" });
const SEM_EMPRESA = "\uffff"; // quem não tem empresa fica no fim
const empresaDe = (e: LinhaEnvio) => e.empresa ?? SEM_EMPRESA;
const porData = (a: LinhaEnvio, b: LinhaEnvio) => a.data_inicio.localeCompare(b.data_inicio) || +a.criado_em - +b.criado_em;
const porNome = (a: LinhaEnvio, b: LinhaEnvio) => NOMES.compare(a.nome, b.nome);

/**
 * Ordena no JavaScript (o banco pode não ordenar acentos como o português: Á antes de B).
 * Sem ordem conhecida, devolve como veio (o padrão da lista, já ordenado pelo banco).
 */
export function ordenarEnvios<T extends LinhaEnvio>(linhas: T[], ordem?: string): T[] {
  const cmp: Record<string, (a: LinhaEnvio, b: LinhaEnvio) => number> = {
    antigos: (a, b) => porData(a, b) || porNome(a, b),
    recentes: (a, b) => -porData(a, b) || porNome(a, b),
    nome: (a, b) => porNome(a, b) || porData(a, b),
    empresa_nome: (a, b) => NOMES.compare(empresaDe(a), empresaDe(b)) || porNome(a, b) || porData(a, b),
    empresa_data: (a, b) => NOMES.compare(empresaDe(a), empresaDe(b)) || porData(a, b) || porNome(a, b),
  };
  return ordem && cmp[ordem] ? [...linhas].sort(cmp[ordem]) : linhas;
}

export type LinhaEnvio = {
  id: string; protocolo: string; nome: string; turma: string | null; turno: string | null; curso: string | null;
  empresa: string | null; tipo: string; descricao_outros: string | null; data_inicio: string; data_fim: string;
  criado_em: Date; no_prazo: boolean; status: string; motivo_status: string | null; retirado_em: Date | null;
  retirado_por: string | null; n_arquivos: number;
  /** Arquivos da versão mais recente do envio (frente, verso...), na ordem em que foram enviados. */
  arquivos: { id: string; mime: string }[];
};

const SELECT = `
  select e.id, e.protocolo, coalesce(a.nome_social, a.nome_completo) as nome, t.nome as turma, t.turno, c.nome as curso,
         emp.nome as empresa, td.nome as tipo, e.descricao_outros, e.data_inicio, e.data_fim, e.criado_em, e.no_prazo,
         e.status, e.motivo_status, e.retirado_em, ur.nome as retirado_por,
         (select count(*)::int from arquivos ar where ar.envio_id = e.id) as n_arquivos,
         coalesce((select json_agg(json_build_object('id', ar.id, 'mime', ar.mime) order by ar.criado_em)
                     from arquivos ar
                    where ar.envio_id = e.id and ar.versao = (select max(a3.versao) from arquivos a3 where a3.envio_id = e.id)), '[]'::json) as arquivos
    from envios e
    join aprendizes a on a.id = e.aprendiz_id
    join tipos_documento td on td.id = e.tipo_id
    left join turmas t on t.id = e.turma_id
    left join cursos c on c.id = t.curso_id
    left join empresas emp on emp.id = e.empresa_id
    left join usuarios_equipe ur on ur.id = e.retirado_por`;

// Alguns drivers devolvem json como texto
const comArquivos = (l: LinhaEnvio): LinhaEnvio => ({ ...l, arquivos: typeof l.arquivos === "string" ? JSON.parse(l.arquivos) : l.arquivos ?? [] });

function montarWhere(visao: Visao | null, f: Filtros, params: unknown[]) {
  const cond: string[] = visao ? [VISOES[visao].where] : [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  const data = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/.test(v) ? v : undefined);
  // Período: o atestado aparece se QUALQUER dia dele cair dentro do intervalo
  if (data(f.de)) cond.push(`e.data_fim >= ${p(f.de)}`);
  if (data(f.ate)) cond.push(`e.data_inicio <= ${p(f.ate)}`);
  if (uuid(f.curso)) cond.push(`t.curso_id = ${p(f.curso)}`);
  if (uuid(f.turma)) cond.push(`e.turma_id = ${p(f.turma)}`);
  if (f.turno && ["manha", "tarde"].includes(f.turno)) cond.push(`t.turno = ${p(f.turno)}`);
  if (uuid(f.empresa)) cond.push(`e.empresa_id = ${p(f.empresa)}`);
  if (uuid(f.tipo)) cond.push(`e.tipo_id = ${p(f.tipo)}`);
  if (f.prazo === "no") cond.push("e.no_prazo");
  if (f.prazo === "fora") cond.push("not e.no_prazo");
  if (f.busca?.trim()) {
    const termo = p(`%${f.busca.trim()}%`);
    cond.push(`(translate(lower(a.nome_completo), 'áàâãéêíóôõúç', 'aaaaeeiooouc') like translate(lower(${termo}), 'áàâãéêíóôõúç', 'aaaaeeiooouc') or e.protocolo ilike ${termo})`);
  }
  return cond.length ? `where ${cond.join(" and ")}` : "";
}

export async function listarEnvios(visao: Visao, f: Filtros, limite = 500) {
  const params: unknown[] = [];
  const where = montarWhere(visao, f, params);
  const linhas = await query<LinhaEnvio>(`${SELECT} ${where} order by ${VISOES[visao].ordem} limit ${limite}`, params);
  return ordenarEnvios(linhas.map(comArquivos), f.ordem);
}

/** Texto da ordem usada, para a tela e para os documentos. */
export const rotuloOrdem = (visao: Visao, ordem?: string) => (ordem && ORDENS[ordem]) || `padrão da lista, ${VISOES[visao].ordemRotulo}`;

export async function enviosPorIds(ids: string[]) {
  const ok = ids.filter((i) => /^[0-9a-f-]{36}$/.test(i));
  if (!ok.length) return [];
  return (await query<LinhaEnvio>(`${SELECT} where e.id = any($1::uuid[]) order by t.nome, a.nome_completo, e.data_inicio`, [ok])).map(comArquivos);
}

export async function contagens(): Promise<Record<Visao, number>> {
  const [r] = await query<Record<Visao, number>>(`
    select count(*) filter (where status = 'enviado')::int as triagem,
           count(*) filter (where status = 'aceito' and retirado_em is null)::int as retirada,
           count(*) filter (where retirado_em is not null)::int as arquivo,
           count(*) filter (where status in ('correcao', 'recusado'))::int as aprendiz
      from envios`);
  return r;
}

export async function opcoesFiltro() {
  const [cursos, turmas, empresas, tipos] = await Promise.all([
    query<{ id: string; nome: string }>("select id, nome from cursos where ativo order by nome"),
    query<{ id: string; nome: string }>("select id, nome from turmas where ativa order by nome"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo order by nome"),
    query<{ id: string; nome: string }>("select id, nome from tipos_documento where ativo order by ordem"),
  ]);
  return { cursos, turmas, empresas, tipos };
}

export async function detalheEnvio(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [envio] = await query<LinhaEnvio & { observacao: string | null; prazo_limite: string; expurgado_em: Date | null; cpf: string; aprendiz_id: string }>(
    SELECT.replace("e.retirado_em, ur.nome as retirado_por", "e.retirado_em, ur.nome as retirado_por, e.observacao, e.prazo_limite, e.expurgado_em, a.cpf, a.id as aprendiz_id") + " where e.id = $1",
    [id],
  );
  if (!envio) return null;
  const [arquivos, eventos] = await Promise.all([
    query<{ id: string; nome_original: string; mime: string; tamanho: number; versao: number; criado_em: Date }>(
      "select id, nome_original, mime, tamanho, versao, criado_em from arquivos where envio_id = $1 order by versao desc, criado_em", [id]),
    query<{ tipo: string; motivo: string | null; em: Date; usuario: string | null }>(
      "select ev.tipo, ev.motivo, ev.em, u.nome as usuario from eventos ev left join usuarios_equipe u on u.id = ev.usuario_id where ev.envio_id = $1 order by ev.em", [id]),
  ]);
  return { envio, arquivos, eventos };
}

/** Próximo da fila de triagem depois deste (para a secretaria seguir sem voltar à lista). */
export async function proximoDaTriagem(depoisDe?: string) {
  const [r] = await query<{ id: string }>(
    `select id from envios where status = 'enviado' and id <> coalesce($1::uuid, '00000000-0000-0000-0000-000000000000') order by criado_em asc limit 1`,
    [depoisDe ?? null]);
  return r?.id ?? null;
}
