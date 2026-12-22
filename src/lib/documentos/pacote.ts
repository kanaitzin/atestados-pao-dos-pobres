import "server-only";
import JSZip from "jszip";
import type { LinhaEnvio } from "@/lib/consultas";
import { carregarAnexos } from "./anexos";
import { dossieDocx, relatorioDocx } from "./docx";
import { dossiePdf, relatorioPdf } from "./pdf";
import type { Relatorio } from "./relatorio";
import { dossieXlsx, relatorioXlsx } from "./xlsx";

/** Formatos que levam os próprios documentos junto, prontos para mandar ao RH da empresa. */
export const FORMATOS_COMPLETOS = ["pdf_completo", "docx_completo", "xlsx_completo"] as const;
export type FormatoCompleto = (typeof FORMATOS_COMPLETOS)[number];
export const ehCompleto = (f?: string | null): f is FormatoCompleto => FORMATOS_COMPLETOS.includes(f as FormatoCompleto);

export type ArquivoGerado = { bytes: Uint8Array; mime: string; nome: string };

/** Só o relatório, sem os documentos. */
const SIMPLES = {
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", gerar: relatorioXlsx },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", gerar: relatorioDocx },
  pdf: { mime: "application/pdf", gerar: relatorioPdf },
} as const;
export type FormatoSimples = keyof typeof SIMPLES;
export const ehSimples = (f?: string | null): f is FormatoSimples => !!f && Object.hasOwn(SIMPLES, f);

export async function gerarSimples(r: Relatorio, formato: FormatoSimples): Promise<ArquivoGerado> {
  return { bytes: await SIMPLES[formato].gerar(r), mime: SIMPLES[formato].mime, nome: `${r.nomeArquivo}.${formato}` };
}

const LEIA_ME = (principal: string) => `Como usar este pacote
=====================

1. Descompacte (extraia) este ZIP numa pasta.
   No Windows: clique com o botão direito e escolha "Extrair tudo".
2. Abra ${principal}.
3. Os links "Abrir arquivo" abrem os documentos originais da pasta "anexos".
   Eles só funcionam com a pasta descompactada, ao lado do arquivo.

Os documentos contêm dados de saúde de aprendizes (LGPD).
Guarde só no local oficial da empresa e apague as cópias de Downloads e do e-mail depois de usar.

Fundação Pão dos Pobres, Programa Jovem Aprendiz.
`;

/**
 * Gera o relatório com os documentos.
 *  - PDF completo: um arquivo só, com a relação e cada documento na sequência.
 *  - Word e Excel completos: um ZIP com o arquivo, a pasta "anexos" com os originais e um LEIA-ME.
 *    Os links do Word e do Excel apontam para a pasta de anexos.
 */
export async function gerarCompleto(formato: FormatoCompleto, r: Relatorio, envios: LinhaEnvio[]): Promise<ArquivoGerado> {
  const itens = await carregarAnexos(envios);
  if (formato === "pdf_completo") {
    return { bytes: await dossiePdf(r, itens), mime: "application/pdf", nome: `${r.nomeArquivo} - com documentos.pdf` };
  }
  const ext = formato === "docx_completo" ? "docx" : "xlsx";
  const principal = `${r.nomeArquivo}.${ext}`;
  const zip = new JSZip();
  zip.file(principal, formato === "docx_completo" ? await dossieDocx(r, itens) : await dossieXlsx(r, itens));
  for (const { anexos } of itens) for (const a of anexos) zip.file(a.caminho, a.original);
  zip.file("LEIA-ME.txt", LEIA_ME(principal).replace(/\n/g, "\r\n"));
  // Fotos e PDFs já são comprimidos: guardar sem recomprimir deixa o ZIP pronto mais rápido
  const bytes = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
  return { bytes, mime: "application/zip", nome: `${r.nomeArquivo} - ${ext === "docx" ? "Word" : "Excel"} com documentos.zip` };
}
