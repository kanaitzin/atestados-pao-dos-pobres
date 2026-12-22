import "server-only";
import { query } from "./db";
import { ETAPAS, dataValida } from "./regras";
import { limitesDoMes, type EnvioDoMes } from "./relatorio-mensal";

export type Visao = "triagem" | "retirada" | "arquivo" | "aprendiz";

export const VISOES: Record<Visao, { titulo: string; descricao: string; where: string; ordem: string; ordemRotulo: string }> = {
  triagem: {
    titulo: ETAPAS.triagem,
    descricao: "Documentos novos esperando conferência. Os mais antigos aparecem primeiro.",
    where: "e.status = 'enviado'",
    ordem: "e.criado_em asc",
    ordemRotulo: "mais antigos primeiro",
  },
  retirada: {
    titulo: ETAPAS.retirada,
    descricao: "Prontos para mandar à empresa. Ao baixar, eles passam para Enviados.",
    where: "e.status = 'aceito' and e.retirado_em is null",
    ordem: "t.nome asc, a.nome_completo asc, e.data_inicio asc",
    ordemRotulo: "por turma e nome",
  },
  arquivo: {
    titulo: ETAPAS.arquivo,
    descricao: "Já baixados para a empresa. Dá para baixar de novo ou voltar para Aceitos.",
    where: "e.retirado_em is not null",
    ordem: "e.retirado_em desc, a.nome_completo asc",
    ordemRotulo: "enviados à empresa mais recentes primeiro",
  },
  aprendiz: {
    titulo: ETAPAS.aprendiz,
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
  /** Recado que o aprendiz escreveu no envio. */
  observacao: string | null;
  /** Lembrete da correção pedida, se já saiu. */
  lembrete_em: Date | null;
  /** Aprendiz sem e-mail no cadastro: não recebe aviso nenhum. */
  sem_email: boolean;
  /** Protocolo de outro envio do mesmo aprendiz que cobre algum destes dias (possível repetido). */
  sobreposto: string | null;
  /** Arquivos da versão mais recente do envio (frente, verso...), na ordem em que foram enviados. */
  arquivos: { id: string; mime: string }[];
};

const SELECT = `
  select e.id, e.protocolo, coalesce(a.nome_social, a.nome_completo) as nome, t.nome as turma, t.turno, c.nome as curso,
         emp.nome as empresa, td.nome as tipo, e.descricao_outros, e.data_inicio, e.data_fim, e.criado_em, e.no_prazo,
         e.status, e.motivo_status, e.retirado_em, ur.nome as retirado_por, e.observacao, coalesce(a.email, '') = '' as sem_email,
         (select max(ev.em) from eventos ev where ev.envio_id = e.id and ev.tipo = 'lembrete' and ev.em >= e.triado_em) as lembrete_em,
         (select o.protocolo from envios o
           where o.aprendiz_id = e.aprendiz_id and o.id <> e.id and o.status in ('enviado', 'aceito')
             and o.data_inicio <= e.data_fim and o.data_fim >= e.data_inicio
           order by o.criado_em limit 1) as sobreposto,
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

const COM = "áàâãäéèêëíìîïóòôõöúùûüçñ";
const SEM = "aaaaaeeeeiiiiooooouuuucn";
/** Compara sem acento e sem maiúsculas, dentro do SQL. */
export const semAcento = (expr: string) => `translate(lower(${expr}), '${COM}', '${SEM}')`;
/** % e _ são curingas do LIKE: quem digita "100%" quer procurar o texto. */
export const termoDeBusca = (busca: string) => `%${busca.trim().replace(/[\\%_]/g, "\\$&")}%`;
/** Busca só com números, pontos e traço vale também como começo de CPF. */
export const cpfNaBusca = (busca: string) => (/^[\d.\-\s]+$/.test(busca) && busca.replace(/\D/g, "").length >= 3 ? busca.replace(/\D/g, "").slice(0, 11) : null);

/** O endereço pode repetir um parâmetro (?busca=a&busca=b): fica o primeiro valor. */
/** Parâmetro repetido no endereço vira um só (o primeiro), e texto enorme é cortado. */
export function limparFiltros<T = Filtros>(f: Record<string, string | string[] | undefined>): T {
  return Object.fromEntries(Object.entries(f).map(([k, v]) => [k, (Array.isArray(v) ? v[0] : v)?.slice(0, 200)]).filter(([, v]) => v)) as T;
}

function montarWhere(visao: Visao | null, f: Filtros, params: unknown[]) {
  const cond: string[] = visao ? [VISOES[visao].where] : [];
  const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
  const data = (v?: string) => (dataValida(v) ? v : undefined);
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
    // Nome de registro ou nome social (o que aparece na tela), protocolo ou CPF
    const termo = p(termoDeBusca(f.busca));
    const cpf = cpfNaBusca(f.busca);
    cond.push(`(${semAcento("concat_ws(' ', a.nome_social, a.nome_completo)")} like ${semAcento(termo)} or e.protocolo ilike ${termo}${cpf ? ` or a.cpf like ${p(`${cpf}%`)}` : ""})`);
  }
  return cond.length ? `where ${cond.join(" and ")}` : "";
}

/** Quantos envios a tela mostra de uma vez. Passando disso, ela avisa e pede um filtro. */
export const LIMITE_LISTA = 500;

export async function listarEnvios(visao: Visao, f: Filtros, limite = LIMITE_LISTA) {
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

export async function contagens(): Promise<Record<Visao | "pedidos" | "assinaturas", number>> {
  const [r] = await query<Record<Visao | "pedidos" | "assinaturas", number>>(`
    select count(*) filter (where status = 'enviado')::int as triagem,
           count(*) filter (where status = 'aceito' and retirado_em is null)::int as retirada,
           count(*) filter (where retirado_em is not null)::int as arquivo,
           count(*) filter (where status in ('correcao', 'recusado'))::int as aprendiz,
           (select count(*)::int from pedidos where situacao = 'aberto') as pedidos,
           (select count(*)::int from declaracoes where assinatura_pedida_em is not null and assinada_em is null and anulada_em is null) as assinaturas
      from envios`);
  return r;
}

type Opcao = { id: string; nome: string };
/** Opções dos filtros numa consulta só: na Vercel cada cópia do site tem uma conexão, e quatro consultas entrariam em fila. */
export async function opcoesFiltro() {
  const lista = (tabela: string, ativo: string, ordem: string) =>
    `(select coalesce(json_agg(json_build_object('id', id, 'nome', nome) order by ${ordem}), '[]'::json) from ${tabela} where ${ativo})`;
  const [r] = await query<Record<"cursos" | "turmas" | "empresas" | "tipos", Opcao[] | string>>(`
    select ${lista("cursos", "ativo", "nome")} as cursos,
           ${lista("turmas", "ativa", "nome")} as turmas,
           ${lista("empresas", "ativo", "nome")} as empresas,
           ${lista("tipos_documento", "ativo", "ordem")} as tipos`);
  const abrir = (v: Opcao[] | string) => (typeof v === "string" ? (JSON.parse(v) as Opcao[]) : v);
  return { cursos: abrir(r.cursos), turmas: abrir(r.turmas), empresas: abrir(r.empresas), tipos: abrir(r.tipos) };
}

/** Total de envios da lista com os filtros, sem o limite da tela. */
export async function contarEnvios(visao: Visao, f: Filtros) {
  const params: unknown[] = [];
  const where = montarWhere(visao, f, params);
  const [{ n }] = await query<{ n: number }>(
    `select count(*)::int as n from envios e join aprendizes a on a.id = e.aprendiz_id left join turmas t on t.id = e.turma_id ${where}`, params);
  return n;
}

/** Envios com algum dia no mês, para o relatório por empresa. Recusados ficam de fora. */
export async function listarDoMes(mes: string) {
  const { de, ate } = limitesDoMes(mes);
  return query<EnvioDoMes>(
    `select e.id, e.protocolo, e.status, e.no_prazo, e.data_inicio, e.data_fim, td.nome as tipo, e.descricao_outros,
            e.aprendiz_id, coalesce(a.nome_social, a.nome_completo) as nome, t.nome as turma, e.empresa_id, emp.nome as empresa
       from envios e
       join aprendizes a on a.id = e.aprendiz_id
       join tipos_documento td on td.id = e.tipo_id
       left join turmas t on t.id = e.turma_id
       left join empresas emp on emp.id = e.empresa_id
      where e.status in ('aceito', 'enviado', 'correcao') and e.data_fim >= $1 and e.data_inicio <= $2`, [de, ate]);
}

/** Empresas para escolher no relatório mensal e o primeiro mês que tem documento. */
export async function opcoesDoRelatorio() {
  const [r] = await query<{ primeiro: string | null; empresas: Opcao[] | string }>(
    `select (select to_char(min(data_inicio), 'YYYY-MM') from envios) as primeiro,
            (select coalesce(json_agg(json_build_object('id', id, 'nome', nome) order by nome), '[]'::json) from empresas where ativo) as empresas`);
  return { primeiro: r.primeiro, empresas: typeof r.empresas === "string" ? (JSON.parse(r.empresas) as Opcao[]) : r.empresas };
}

/** Outros envios do mesmo aprendiz, para comparar na hora de decidir. */
export async function outrosEnvios(aprendizId: string, menosEste: string) {
  return query<{ id: string; protocolo: string; tipo: string; data_inicio: string; data_fim: string; status: string; retirado: boolean }>(
    `select e.id, e.protocolo, coalesce(e.descricao_outros, td.nome) as tipo, e.data_inicio, e.data_fim, e.status, e.retirado_em is not null as retirado
       from envios e join tipos_documento td on td.id = e.tipo_id
      where e.aprendiz_id = $1 and e.id <> $2 order by e.data_inicio desc limit 6`, [aprendizId, menosEste]);
}

/** Quem abriu ou baixou os arquivos deste envio (LGPD). Miniaturas da lista ficam de fora: aparecem para todos. */
export async function acessosDoEnvio(envioId: string) {
  return query<{ em: Date; quem: string; acao: string }>(
    `select l.em, coalesce(u.nome, 'Aprendiz') as quem, l.acao
       from log_acesso l join arquivos ar on ar.id = l.arquivo_id left join usuarios_equipe u on u.id = l.usuario_id
      where ar.envio_id = $1 and l.acao <> 'miniatura' order by l.em desc limit 30`, [envioId]);
}

export async function detalheEnvio(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [envio] = await query<LinhaEnvio & { prazo_limite: string; expurgado_em: Date | null; cpf: string; aprendiz_id: string }>(
    SELECT.replace("e.observacao,", "e.observacao, e.prazo_limite, e.expurgado_em, a.cpf, a.id as aprendiz_id,") + " where e.id = $1",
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
