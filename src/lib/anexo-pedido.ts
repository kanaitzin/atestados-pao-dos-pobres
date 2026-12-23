import "server-only";
import { randomUUID } from "node:crypto";
import { query, type Q } from "./db";
import { limparParte } from "./nome-arquivo";
import { ANEXO_MB } from "./pedidos";
import { detectarMime } from "./regras";
import { EXTENSAO, armazenamento, salvarArquivo } from "./storage";

export type Anexo = { path: string; nome: string; mime: string };

/**
 * Confere e guarda o arquivo, ainda sem ligar ao pedido. Ele entra em "uploads" antes de subir: se a resposta
 * não for gravada, a limpeza diária apaga o arquivo, e nada fica esquecido no armazenamento.
 */
export async function guardarAnexo(arquivo: File, aprendizId: string): Promise<Anexo | { erro: string }> {
  if (arquivo.size > ANEXO_MB * 1024 * 1024) return { erro: `O documento passa de ${ANEXO_MB} MB. Diminua o arquivo e tente de novo.` };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const mime = detectarMime(bytes);
  // HEIC (foto do iPhone) não abre em muitos celulares e computadores
  if (!mime || mime === "image/heic") return { erro: "O documento precisa ser PDF, JPG ou PNG." };
  // O navegador manda aspas e quebras de linha do nome codificadas (%22)
  const nome = `${limparParte(arquivo.name.replace(/%22|%0D|%0A/gi, " ").replace(/\.[a-z0-9]{1,5}$/i, ""), 80) || "Documento"}.${EXTENSAO[mime]}`;
  const path = randomUUID();
  await query("insert into uploads (aprendiz_id, storage_path, nome_original, tamanho_declarado) values ($1, $2, $3, $4)", [aprendizId, path, nome, bytes.length]);
  await salvarArquivo(path, bytes, mime);
  return { path, nome, mime };
}

export const marcarUsado = (q: Q, path: string) => q("update uploads set usado_em = now() where storage_path = $1", [path]);

/** Solta o anexo antigo dentro da transação; o arquivo sai logo depois ou, se o armazenamento falhar, na limpeza diária. */
export const soltar = (q: Q, path: string) => q("update uploads set usado_em = null, criado_em = now() - interval '2 days' where storage_path = $1", [path]);
export async function apagarSolto(path: string) {
  await armazenamento.apagar([path]);
  await query("delete from uploads where storage_path = $1 and usado_em is null", [path]);
}
