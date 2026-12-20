import { query } from "@/lib/db";
import { aprendizAtual, equipeAtual } from "@/lib/sessao";
import { lerArquivo } from "@/lib/storage";
import sharp from "sharp";
import { paginasDoPdf } from "@/lib/documentos/paginas-pdf";

const REDUZ = new Set(["image/jpeg", "image/png", "image/webp"]);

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
  const busca = new URL(req.url).searchParams;
  const miniatura = busca.has("miniatura");
  const baixar = busca.has("baixar");
  const acao = miniatura ? "miniatura" : baixar ? "baixar" : "visualizar";
  await query("insert into log_acesso (usuario_id, aprendiz_id, arquivo_id, acao) values ($1, $2, $3, $4)", [
    equipe?.id ?? null, equipe ? null : aprendiz!.id, id, acao,
  ]);
  const bytes = await lerArquivo(arq.storage_path);
  if (miniatura) {
    // A lista só precisa de uma imagem pequena: poupa dados no celular da equipe.
    // Do PDF, mostra o alto da primeira página.
    const pequena = REDUZ.has(arq.mime)
      ? await sharp(bytes).rotate().resize(160, 160, { fit: "cover" }).webp({ quality: 70 }).toBuffer().catch(() => null)
      : arq.mime === "application/pdf"
        ? (await paginasDoPdf(new Uint8Array(bytes), { max: 1, escala: 0.6, formato: "webp", lado: 160 }))[0]?.bytes ?? null
        : null;
    if (pequena) return new Response(new Uint8Array(pequena), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });
    return new Response(null, { status: 204 });
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": arq.mime,
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename="${encodeURIComponent(arq.nome_original)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
