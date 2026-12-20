import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { PDFiumLibrary } from "@hyzyla/pdfium";
import sharp from "sharp";

/**
 * Transforma páginas de PDF em imagens, com o PDFium (o motor de PDF do Chrome) compilado para
 * WebAssembly: roda em qualquer servidor, sem programa instalado. Serve para o PDF do aprendiz
 * aparecer como folha no Word e no Excel, e para a miniatura da lista mostrar a primeira página.
 */
let biblioteca: Promise<PDFiumLibrary> | undefined;
function pdfium() {
  biblioteca ??= (async () => {
    const { PDFiumLibrary } = await import("@hyzyla/pdfium");
    // O arquivo .wasm vai junto no deploy (veja outputFileTracingIncludes em next.config.ts)
    const wasmBinary = await fs.readFile(path.join(process.cwd(), "node_modules/@hyzyla/pdfium/dist/pdfium.wasm"));
    return PDFiumLibrary.init({ wasmBinary: wasmBinary.buffer.slice(wasmBinary.byteOffset, wasmBinary.byteOffset + wasmBinary.byteLength) as ArrayBuffer });
  })();
  biblioteca.catch(() => { biblioteca = undefined; });
  return biblioteca;
}

export type Pagina = { bytes: Uint8Array; largura: number; altura: number };

/**
 * Até `max` páginas como JPEG. `escala` 2 dá 144 pontos por polegada: o bastante para ler.
 * Devolve lista vazia se o PDF não abrir (protegido por senha ou corrompido).
 */
export async function paginasDoPdf(bytes: Uint8Array, opcoes: { max?: number; escala?: number; formato?: "jpeg" | "webp"; lado?: number } = {}): Promise<Pagina[]> {
  const { max = 6, escala = 2, formato = "jpeg", lado } = opcoes;
  try {
    const lib = await pdfium();
    const doc = await lib.loadDocument(bytes);
    try {
      const saida: Pagina[] = [];
      for (const pagina of doc.pages()) {
        if (saida.length >= max) break;
        const r = await pagina.render({
          scale: escala,
          render: async (o) => {
            let img = sharp(o.data, { raw: { width: o.width, height: o.height, channels: 4 } }).flatten({ background: "#ffffff" });
            if (lado) img = img.resize(lado, lado, { fit: "cover", position: "top" });
            return formato === "webp" ? img.webp({ quality: 70 }).toBuffer() : img.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
          },
        });
        saida.push({ bytes: new Uint8Array(r.data), largura: lado ?? r.width, altura: lado ?? r.height });
      }
      return saida;
    } finally {
      doc.destroy();
    }
  } catch {
    return [];
  }
}
