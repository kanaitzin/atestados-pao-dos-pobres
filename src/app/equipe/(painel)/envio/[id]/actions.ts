"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { avisarDecisao } from "@/lib/email";
import { revalidatePath } from "next/cache";
import { transacao } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { proximoDaTriagem } from "@/lib/consultas";

/** feito: a decisão que foi gravada (só na prévia da lista, onde a página não muda). */
export type EstadoTriagem = { erro?: string; feito?: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export async function triar(_: EstadoTriagem, form: FormData): Promise<EstadoTriagem> {
  const u = await exigirEquipe();
  const id = String(form.get("id") ?? "");
  const decisao = String(form.get("decisao") ?? "");
  const motivo = String(form.get("motivo") ?? "").trim().slice(0, 500) || null;
  if (!UUID.test(id) || !["aceito", "correcao", "recusado"].includes(decisao)) return { erro: "Ação inválida." };
  if (decisao !== "aceito" && !motivo) return { erro: "Escreva o motivo. O aprendiz vai ver essa mensagem." };

  const ok = await transacao(async (q) => {
    const r = await q<{ id: string }>(
      `update envios set status = $2, motivo_status = $3, triado_por = $4, triado_em = now(), atualizado_em = now()
        where id = $1 and status = 'enviado' returning id`,
      [id, decisao, decisao === "aceito" ? null : motivo, u.id],
    );
    if (!r.length) return false;
    await q("insert into eventos (envio_id, tipo, motivo, usuario_id) values ($1, $2, $3, $4)", [id, decisao, motivo, u.id]);
    return true;
  });
  if (!ok) return { erro: "Este documento já foi analisado por outra pessoa. Atualize a página." };
  if (decisao !== "aceito") after(() => avisarDecisao(id, decisao as "correcao" | "recusado", motivo!));
  revalidatePath("/equipe", "layout");
  if (form.get("na_lista") === "1") return { feito: decisao };
  const proximo = await proximoDaTriagem(id);
  redirect(proximo && form.get("seguir") === "1" ? `/equipe/envio/${proximo}` : "/equipe/triagem");
}

/**
 * Desfaz a decisão: aceito (ainda não enviado à empresa), com correção pedida ou recusado volta para a Triagem.
 * O histórico guarda a decisão desfeita e quem reabriu.
 */
export async function reabrir(_: { erro?: string }, form: FormData): Promise<{ erro?: string; ok?: boolean }> {
  const u = await exigirEquipe();
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return { erro: "Envio inválido." };
  const ok = await transacao(async (q) => {
    const r = await q(
      `update envios set status = 'enviado', motivo_status = null, triado_por = null, triado_em = null, atualizado_em = now()
        where id = $1 and status in ('aceito', 'correcao', 'recusado') and retirado_em is null and expurgado_em is null returning id`, [id]);
    if (!r.length) return false;
    await q("insert into eventos (envio_id, tipo, usuario_id) values ($1, 'reaberto', $2)", [id, u.id]);
    return true;
  });
  if (!ok) return { erro: "Este envio não pode mais voltar para a Triagem. Atualize a página." };
  revalidatePath("/equipe", "layout");
  return { ok: true };
}
