"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { registrar } from "@/lib/auditoria";
import { transacao } from "@/lib/db";
import { avisarPedidoRespondido } from "@/lib/email";
import { SITUACOES, TIPOS_PEDIDO, validarResposta, type Situacao, type TipoPedido } from "@/lib/pedidos";
import { exigirEquipe } from "@/lib/sessao";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
type Mudado = { aprendiz_id: string; tipo: TipoPedido; nome: string };
const NOME = "(select coalesce(a.nome_social, a.nome_completo) from aprendizes a where a.id = p.aprendiz_id) as nome";

// A auditoria guarda quem respondeu e como ficou, não o texto: ele já está no pedido.
const anotar = (id: string, usuarioId: string, p: Mudado, situacao: Situacao) =>
  ({ usuarioId, entidade: "pedido", entidadeId: id, acao: "responder", depois: { lista: TIPOS_PEDIDO[p.tipo].rotulo, nome: p.nome, situacao: SITUACOES[situacao].rotulo } }) as const;

export async function responder(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const id = String(f.get("id") ?? "");
  // de: a situação que estava na tela. Se outra pessoa respondeu antes, a resposta dela não é trocada sem querer.
  const de = String(f.get("de") ?? "");
  const r = validarResposta(f.get("situacao"), f.get("resposta"));
  if ("erro" in r) return r;
  if (!UUID.test(id) || (de !== "aberto" && de !== "andamento")) return { erro: "Pedido não encontrado." };
  const p = await transacao(async (q) => {
    const [m] = await q<Mudado>(
      `update pedidos p set situacao = $2, resposta = $3, respondido_por = $4, respondido_em = now() where p.id = $1 and p.situacao = $5
       returning p.aprendiz_id, p.tipo, ${NOME}`, [id, r.situacao, r.resposta, u.id, de]);
    if (m) await registrar(anotar(id, u.id, m, r.situacao), q);
    return m;
  });
  if (!p) return { erro: "Este pedido mudou: outra pessoa respondeu ou o aprendiz cancelou. Atualize a página." };
  if (r.situacao !== "andamento") after(() => avisarPedidoRespondido(p.aprendiz_id));
  revalidatePath("/equipe", "layout");
  redirect(`/equipe/pedidos?ver=${de === "aberto" ? "novos" : "andamento"}&ok=${r.situacao}`);
}

/** Respondeu errado, ou o aprendiz voltou com dúvida: o pedido volta para "Em andamento", com a resposta que já tinha. */
export async function reabrirPedido(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const id = String(f.get("id") ?? "");
  const ok = UUID.test(id) && (await transacao(async (q) => {
    const [m] = await q<Mudado>(
      `update pedidos p set situacao = 'andamento', respondido_por = $2, respondido_em = now() where p.id = $1 and p.situacao in ('pronto', 'recusado')
       returning p.aprendiz_id, p.tipo, ${NOME}`, [id, u.id]);
    if (m) await registrar(anotar(id, u.id, m, "andamento"), q);
    return !!m;
  }));
  if (!ok) return { erro: "Este pedido não pode ser reaberto. Atualize a página." };
  revalidatePath("/equipe", "layout");
  redirect("/equipe/pedidos?ver=andamento&ok=reaberto");
}
