import { query } from "@/lib/db";
import { aprendizAtual, equipeAtual } from "@/lib/sessao";
import { lerArquivo } from "@/lib/storage";

/** Entrega um arquivo só para a equipe ou para o próprio aprendiz. Toda abertura fica registrada. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Não encontrado", { status: 404 });
  const [equipe, aprendiz] = await Promise.all([equipeAtual(), aprendizAtual()]);
  if (!equipe && !aprendiz) return new Response("Entre para ver este arquivo.", { status: 401 });

  const [arq] = await query<{ storage_path: string; mime: string; nome_original: string; aprendiz_id: string }>(
    "select ar.storage_path, ar.mime, ar.nome_original, e.aprendiz_id from arquivos ar join envios e on e.id = ar.envio_id where ar.id = $1",
    [id],
  );
  if (!arq || (!equipe && arq.aprendiz_id !== aprendiz?.id)) return new Response("Não encontrado", { status: 404 });

  // Miniatura da lista também é uma abertura do documento: fica registrada, mas separada
  const acao = new URL(req.url).searchParams.has("miniatura") ? "miniatura" : "visualizar";
  await query("insert into log_acesso (usuario_id, aprendiz_id, arquivo_id, acao) values ($1, $2, $3, $4)", [
    equipe?.id ?? null, equipe ? null : aprendiz!.id, id, acao,
  ]);
  const bytes = await lerArquivo(arq.storage_path);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": arq.mime,
      "Content-Disposition": `inline; filename="${encodeURIComponent(arq.nome_original)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
