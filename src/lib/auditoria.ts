import "server-only";
import { createHash } from "node:crypto";
import { query, type Q } from "./db";

export type Registro = {
  usuarioId: string | null;
  entidade: "aprendiz" | "turma" | "empresa" | "curso" | "tipo" | "equipe" | "importacao" | "expurgo" | "download" | "declaracao" | "pedido";
  entidadeId?: string | null;
  acao: "criar" | "alterar" | "importar" | "expurgar" | "baixar" | "anular" | "responder" | "assinar";
  antes?: Record<string, unknown> | null;
  depois?: Record<string, unknown> | null;
};

/**
 * Nunca guarda o hash da senha. No lugar dele fica uma "impressão" curta, só para
 * a auditoria mostrar que a senha foi trocada ou removida, sem revelar nada dela.
 */
const limpar = (o?: Record<string, unknown> | null) => {
  if (!o) return null;
  if (!("senha_hash" in o)) return o;
  const { senha_hash, ...resto } = o;
  return { ...resto, senha: senha_hash ? createHash("sha256").update(String(senha_hash)).digest("hex").slice(0, 12) : null };
};

export async function registrar(r: Registro, q: Q = query) {
  await q(
    "insert into auditoria (usuario_id, entidade, entidade_id, acao, antes, depois) values ($1, $2, $3, $4, $5, $6)",
    [r.usuarioId, r.entidade, r.entidadeId ?? null, r.acao, limpar(r.antes), limpar(r.depois)],
  );
}

/** Lê uma linha como objeto simples, para guardar o "antes" e o "depois". */
export async function foto(q: Q, tabela: "aprendizes" | "turmas" | "empresas" | "cursos" | "tipos_documento" | "usuarios_equipe", id: string | null | undefined) {
  if (!id) return null;
  const [r] = await q<{ j: Record<string, unknown> }>(`select to_jsonb(t) as j from ${tabela} t where id = $1`, [id]);
  return r?.j ?? null;
}

/** Campos que mudaram entre antes e depois. */
export function diferencas(antes: Record<string, unknown> | null, depois: Record<string, unknown> | null) {
  if (!depois) return [];
  const chaves = new Set([...Object.keys(antes ?? {}), ...Object.keys(depois)]);
  const out: { campo: string; de: unknown; para: unknown }[] = [];
  for (const k of chaves) {
    if (["id", "criado_em", "ultimo_acesso"].includes(k)) continue;
    const de = antes?.[k] ?? null;
    const para = depois[k] ?? null;
    if (JSON.stringify(de) !== JSON.stringify(para)) out.push({ campo: k, de, para });
  }
  return out;
}

export type LinhaAuditoria = {
  id: number; entidade: string; entidade_id: string | null; acao: string; em: Date; usuario: string | null;
  antes: Record<string, unknown> | null; depois: Record<string, unknown> | null;
};

export async function historico(filtro: { entidade?: string; entidadeId?: string; limite?: number }) {
  const cond: string[] = [];
  const p: unknown[] = [];
  if (filtro.entidade) { p.push(filtro.entidade); cond.push(`a.entidade = $${p.length}`); }
  if (filtro.entidadeId) { p.push(filtro.entidadeId); cond.push(`a.entidade_id = $${p.length}`); }
  return query<LinhaAuditoria>(
    `select a.id, a.entidade, a.entidade_id, a.acao, a.em, a.antes, a.depois, u.nome as usuario
       from auditoria a left join usuarios_equipe u on u.id = a.usuario_id
      ${cond.length ? "where " + cond.join(" and ") : ""} order by a.em desc, a.id desc limit ${Math.min(filtro.limite ?? 200, 1000)}`, p);
}
