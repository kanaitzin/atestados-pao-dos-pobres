import { query } from "@/lib/db";
import { aprendizAtual, equipeAtual } from "@/lib/sessao";
import { lerArquivo } from "@/lib/storage";
import sharp from "sharp";
import { paginasDoPdf } from "@/lib/documentos/paginas-pdf";
import { anexo } from "@/lib/nome-arquivo";

const REDUZ = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Miniaturas prontas, na memória desta cópia do site (uns 3 KB cada, até 400). O conteúdo de um arquivo
 * nunca muda. A permissão é conferida no banco antes, em todo pedido.
 */
const miniaturas = new Map<string, Uint8Array>();
function guardarMiniatura(id: string, bytes: Uint8Array) {
  if (miniaturas.size >= 400) miniaturas.delete(miniaturas.keys().next().value!);
  miniaturas.set(id, bytes);
}
const respostaMiniatura = (bytes: Uint8Array) =>
  new Response(bytes as BodyInit, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" } });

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
  // A miniatura é registrada uma vez por dia para cada pessoa: a lista pede todas a cada visita.
  await query(
    `insert into log_acesso (usuario_id, aprendiz_id, arquivo_id, acao)
     select $1::uuid, $2::uuid, $3::uuid, $4::text
      where $4::text <> 'miniatura' or not exists (
        select 1 from log_acesso where arquivo_id = $3::uuid and acao = 'miniatura' and em > now() - interval '1 day'
           and usuario_id is not distinct from $1::uuid and aprendiz_id is not distinct from $2::uuid)`,
    [equipe?.id ?? null, equipe ? null : aprendiz!.id, id, acao],
  );
  const pronta = miniatura && miniaturas.get(id);
  if (pronta) return respostaMiniatura(pronta);
  const bytes = await lerArquivo(arq.storage_path);
  if (miniatura) {
    // A lista só precisa de uma imagem pequena: poupa dados no celular da equipe.
    // Do PDF, mostra o alto da primeira página.
    const pequena = REDUZ.has(arq.mime)
      ? await sharp(bytes).rotate().resize(160, 160, { fit: "cover" }).webp({ quality: 70 }).toBuffer().catch(() => null)
      : arq.mime === "application/pdf"
        ? (await paginasDoPdf(new Uint8Array(bytes), { max: 1, escala: 0.6, formato: "webp", lado: 160 }))[0]?.bytes ?? null
        : null;
    if (pequena) {
      guardarMiniatura(id, new Uint8Array(pequena));
      return respostaMiniatura(new Uint8Array(pequena));
    }
    return new Response(null, { status: 204 });
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": arq.mime,
      "Content-Disposition": baixar ? anexo(arq.nome_original) : anexo(arq.nome_original).replace(/^attachment/, "inline"),
      "Cache-Control": "private, no-store",
    },
  });
}
