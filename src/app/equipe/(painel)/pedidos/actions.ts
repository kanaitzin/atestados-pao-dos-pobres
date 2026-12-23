"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { registrar } from "@/lib/auditoria";
import { apagarSolto, guardarAnexo, marcarUsado, soltar } from "@/lib/anexo-pedido";
import { query, transacao } from "@/lib/db";
import { avisarPedidoRespondido } from "@/lib/email";
import { SITUACOES, TIPOS_PEDIDO, validarResposta, type Situacao, type TipoPedido } from "@/lib/pedidos";
import { exigirEquipe } from "@/lib/sessao";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
type Mudado = { aprendiz_id: string; tipo: TipoPedido; nome: string };
const NOME = "(select coalesce(a.nome_social, a.nome_completo) from aprendizes a where a.id = p.aprendiz_id) as nome";

// A auditoria guarda quem respondeu e como ficou, não o texto: ele já está no pedido.
const MUDOU = "Este pedido mudou: outra pessoa respondeu ou o aprendiz cancelou. Atualize a página.";
const anotar = (id: string, usuarioId: string, p: Mudado, situacao: Situacao, anexo?: "enviado" | "retirado") =>
  ({ usuarioId, entidade: "pedido", entidadeId: id, acao: "responder", depois: { lista: TIPOS_PEDIDO[p.tipo].rotulo, nome: p.nome, situacao: SITUACOES[situacao].rotulo, ...(anexo && { anexo }) } }) as const;

export async function responder(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const id = String(f.get("id") ?? "");
  // de: a situação que estava na tela. Se outra pessoa respondeu antes, a resposta dela não é trocada sem querer.
  const de = String(f.get("de") ?? "");
  if (!UUID.test(id) || (de !== "aberto" && de !== "andamento")) return { erro: "Pedido não encontrado." };
  const [atual] = await query<{ aprendiz_id: string; situacao: string; anexo_path: string | null }>("select aprendiz_id, situacao, anexo_path from pedidos where id = $1", [id]);
  const arquivo = f.get("anexo") instanceof File && (f.get("anexo") as File).size ? (f.get("anexo") as File) : null;
  const tirar = !arquivo && f.get("tirar_anexo") === "on";
  const r = validarResposta(f.get("situacao"), f.get("resposta"), !!arquivo || (!!atual?.anexo_path && !tirar));
  if ("erro" in r) return r;
  if (atual?.situacao !== de) return { erro: MUDOU };
  const novo = arquivo && await guardarAnexo(arquivo, atual.aprendiz_id).catch((e: Error) => { console.error("[pedidos] anexo:", e.message); return { erro: "O documento não subiu. Tente de novo em instantes." }; });
  if (novo && "erro" in novo) return novo;
  const p = await transacao(async (q) => {
    const [antes] = await q<{ anexo_path: string | null }>("select anexo_path from pedidos where id = $1 for update", [id]);
    const [m] = await q<Mudado>(
      `update pedidos p set situacao = $2, resposta = $3, respondido_por = $4, respondido_em = now() where p.id = $1 and p.situacao = $5
       returning p.aprendiz_id, p.tipo, ${NOME}`, [id, r.situacao, r.resposta, u.id, de]);
    if (!m) return null;
    let solto: string | null = null;
    if (novo || tirar) {
      await q("update pedidos set anexo_path = $2, anexo_nome = $3, anexo_mime = $4 where id = $1", [id, novo?.path ?? null, novo?.nome ?? null, novo?.mime ?? null]);
      if (novo) await marcarUsado(q, novo.path);
      if (antes.anexo_path) await soltar(q, (solto = antes.anexo_path));
    }
    await registrar(anotar(id, u.id, m, r.situacao, novo ? "enviado" : tirar && antes.anexo_path ? "retirado" : undefined), q);
    return { ...m, solto };
  });
  if (!p) return { erro: MUDOU };
  const { solto } = p;
  if (solto) after(() => apagarSolto(solto).catch((e: Error) => console.error("[pedidos] anexo antigo fica para a limpeza diária:", e.message)));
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
