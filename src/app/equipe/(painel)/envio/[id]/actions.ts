"use server";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { avisarDecisao } from "@/lib/email";
import { revalidatePath } from "next/cache";
import { transacao } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { proximoDaTriagem } from "@/lib/consultas";

export async function triar(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const id = String(form.get("id") ?? "");
  const decisao = String(form.get("decisao") ?? "");
  const motivo = String(form.get("motivo") ?? "").trim().slice(0, 500) || null;
  if (!["aceito", "correcao", "recusado"].includes(decisao)) return { erro: "Ação inválida." };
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
  const proximo = await proximoDaTriagem(id);
  redirect(proximo && form.get("seguir") === "1" ? `/equipe/envio/${proximo}` : "/equipe/triagem");
}
