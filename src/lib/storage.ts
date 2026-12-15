import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Armazenamento dos arquivos. Em dev: pasta local .data/arquivos (fora de /public, nunca servida direto).
 * Em produção: trocar por Supabase Storage em bucket PRIVADO (ver docs/ARQUITETURA.md §5).
 * O caminho é sempre um UUID, nunca o nome do aluno.
 */
const RAIZ = path.join(process.cwd(), ".data", "arquivos");

function seguro(storagePath: string) {
  if (!/^[0-9a-f-]{36}\.(pdf|jpg|png|webp|heic)$/.test(storagePath)) throw new Error("Caminho de arquivo inválido");
  return path.join(RAIZ, storagePath);
}

export async function salvarArquivo(storagePath: string, bytes: Uint8Array) {
  await fs.mkdir(RAIZ, { recursive: true });
  await fs.writeFile(seguro(storagePath), bytes);
}

export async function lerArquivo(storagePath: string): Promise<Buffer> {
  return fs.readFile(seguro(storagePath));
}

export const EXTENSAO: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
