import "server-only";
import sharp from "sharp";
import { query } from "@/lib/db";
import type { LinhaEnvio } from "@/lib/consultas";
import { EXTENSAO, lerArquivo } from "@/lib/storage";
import { slugArquivo } from "@/lib/regras";
import { paginasDoPdf, type Pagina } from "./paginas-pdf";

/** Um arquivo enviado pelo aprendiz, pronto para entrar nos documentos e na pasta de anexos. */
export type Anexo = {
  id: string;
  mime: string;
  /** Bytes originais, como o aprendiz mandou: vão para a pasta de anexos. */
  original: Uint8Array;
  /** Caminho dentro do pacote, por exemplo "anexos/001_ANA_SOUZA_ATESTADO_MEDICO_10-12_ATS-2026-000012.jpg". */
  caminho: string;
  /**
   * Folhas como imagem (JPEG), para colocar no Word, no Excel e no PDF: a foto já girada e reduzida,
   * ou as páginas do PDF (até 6). Vazia quando o formato não abre (HEIC, PDF com senha).
   */
  imagens: Pagina[];
};

export type EnvioComAnexos = { envio: LinhaEnvio; anexos: Anexo[] };

const SIMULTANEOS = 6;

/** Executa em paralelo, com no máximo 6 ao mesmo tempo, e devolve na ordem. */
export async function emLotes<T, R>(itens: T[], fn: (t: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = new Array(itens.length);
  let proximo = 0;
  await Promise.all(Array.from({ length: Math.min(SIMULTANEOS, itens.length) }, async () => {
    while (proximo < itens.length) {
      const i = proximo++;
      saida[i] = await fn(itens[i]);
    }
  }));
  return saida;
}

/** Gira pela orientação da câmera e reduz para no máximo 1600 px: nítido para ler e leve para mandar por e-mail. */
async function prepararImagens(bytes: Uint8Array, mime: string): Promise<Pagina[]> {
  if (mime === "application/pdf") return paginasDoPdf(bytes);
  if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return [];
  try {
    const { data, info } = await sharp(bytes).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 80, mozjpeg: true }).toBuffer({ resolveWithObject: true });
    return [{ bytes: new Uint8Array(data), largura: info.width, altura: info.height }];
  } catch {
    return [];
  }
}

/** Nome do arquivo na pasta de anexos: número da lista, aprendiz, documento, datas e protocolo. */
export function caminhoDoAnexo(e: LinhaEnvio, i: number, k: number, total: number, mime: string) {
  const doc = slugArquivo(e.descricao_outros ? `OUTROS ${e.descricao_outros}` : e.tipo);
  const dm = (d: string) => `${d.slice(8, 10)}-${d.slice(5, 7)}`;
  const datas = e.data_inicio === e.data_fim ? dm(e.data_inicio) : `${dm(e.data_inicio)}_a_${dm(e.data_fim)}`;
  return `anexos/${String(i + 1).padStart(3, "0")}_${slugArquivo(e.nome)}_${doc}_${datas}_${e.protocolo}${total > 1 ? `_${k + 1}` : ""}.${EXTENSAO[mime] ?? "bin"}`;
}

/** Lê os arquivos da versão mais recente de cada envio, na ordem da lista. */
export async function carregarAnexos(envios: LinhaEnvio[]): Promise<EnvioComAnexos[]> {
  const ids = envios.flatMap((e) => e.arquivos.map((a) => a.id));
  const caminhos = ids.length
    ? new Map((await query<{ id: string; storage_path: string }>("select id, storage_path from arquivos where id = any($1::uuid[])", [ids])).map((r) => [r.id, r.storage_path]))
    : new Map<string, string>();
  const tarefas = envios.flatMap((e, i) => e.arquivos.map((a, k) => ({ e, i, k, a })));
  const prontos = await emLotes(tarefas, async ({ e, i, k, a }) => {
    const caminho = caminhos.get(a.id);
    if (!caminho) return null;
    const original = new Uint8Array(await lerArquivo(caminho));
    return { envioId: e.id, anexo: { id: a.id, mime: a.mime, original, caminho: caminhoDoAnexo(e, i, k, e.arquivos.length, a.mime), imagens: await prepararImagens(original, a.mime) } };
  });
  return envios.map((envio) => ({ envio, anexos: prontos.filter((p) => p?.envioId === envio.id).map((p) => p!.anexo) }));
}
