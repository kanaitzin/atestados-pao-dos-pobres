import { query } from "@/lib/db";
import { anexo } from "@/lib/nome-arquivo";
import { ANEXO_LIBERADO } from "@/lib/pedidos-servidor";
import { aprendizAtual, equipeAtual } from "@/lib/sessao";
import { lerArquivo } from "@/lib/storage";

const erro = (mensagem: string, status: number) => Response.json({ erro: mensagem }, { status });

/** Documento da resposta: só para a equipe e para quem fez o pedido. Toda abertura fica registrada. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [equipe, aprendiz] = await Promise.all([equipeAtual(), aprendizAtual()]);
  if (!equipe && !aprendiz) return erro("Sua sessão expirou. Entre de novo.", 401);
  const [p] = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)
    ? await query<{ aprendiz_id: string; anexo_path: string; anexo_nome: string; anexo_mime: string; liberado: boolean }>(
      `select p.aprendiz_id, p.anexo_path, p.anexo_nome, p.anexo_mime, ${ANEXO_LIBERADO} as liberado from pedidos p where p.id = $1 and p.anexo_path is not null`, [id])
    : [];
  if (!p || (!equipe && (p.aprendiz_id !== aprendiz!.id || !p.liberado))) return erro("Este documento não está mais disponível. Atualize a página.", 404);
  await query("insert into log_acesso (usuario_id, aprendiz_id, pedido_id, acao) values ($1, $2, $3, 'baixar_anexo')", [equipe?.id ?? null, equipe ? null : aprendiz!.id, id]);
  const bytes = await lerArquivo(p.anexo_path).catch((e: Error) => { console.error("[pedidos] anexo:", e.message); return null; });
  if (!bytes) return erro("Não consegui abrir o documento agora. Tente de novo em instantes.", 503);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": p.anexo_mime, "Content-Disposition": anexo(p.anexo_nome), "Cache-Control": "private, no-store" } });
}
