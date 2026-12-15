import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Armazenamento dos arquivos, com dois drivers:
 *  - local (dev): pasta .data/arquivos, nunca servida direto
 *  - supabase (produção): bucket PRIVADO, ativado por SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *
 * O navegador nunca recebe acesso ao bucket: ele ganha uma URL de envio de uso único
 * para um caminho que o servidor escolheu (UUID, sem nome do aluno).
 */

export const EXTENSAO: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export type UrlDeEnvio = { url: string; metodo: "PUT"; headers: Record<string, string> };

type Driver = {
  nome: "local" | "supabase";
  urlDeEnvio(storagePath: string, uploadId: string, mime: string): Promise<UrlDeEnvio>;
  salvar(storagePath: string, bytes: Uint8Array, mime: string): Promise<void>;
  ler(storagePath: string): Promise<Buffer>;
  apagar(storagePaths: string[]): Promise<void>;
};

const CAMINHO_VALIDO = /^[0-9a-f-]{36}(\.(pdf|jpg|png|webp|heic))?$/;
function validar(storagePath: string) {
  if (!CAMINHO_VALIDO.test(storagePath)) throw new Error("Caminho de arquivo inválido");
  return storagePath;
}

// ---------- local ----------
const RAIZ = path.join(process.env.PASTA_DADOS || path.join(process.cwd(), ".data"), "arquivos");
const local: Driver = {
  nome: "local",
  async urlDeEnvio(_storagePath, uploadId, mime) {
    // O PUT cai em /api/uploads/[id], que confere a sessão do aprendiz.
    return { url: `/api/uploads/${uploadId}`, metodo: "PUT", headers: { "Content-Type": mime || "application/octet-stream" } };
  },
  async salvar(storagePath, bytes) {
    await fs.mkdir(RAIZ, { recursive: true });
    await fs.writeFile(path.join(RAIZ, validar(storagePath)), bytes);
  },
  async ler(storagePath) {
    return fs.readFile(path.join(RAIZ, validar(storagePath)));
  },
  async apagar(paths) {
    await Promise.all(paths.map((p) => fs.rm(path.join(RAIZ, validar(p)), { force: true })));
  },
};

// ---------- supabase ----------
const BUCKET = process.env.SUPABASE_BUCKET || "atestados";
let cliente: Promise<SupabaseClient> | undefined;
function supa() {
  cliente ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }),
  );
  return cliente;
}
const supabase: Driver = {
  nome: "supabase",
  async urlDeEnvio(storagePath, _uploadId, mime) {
    const { data, error } = await (await supa()).storage.from(BUCKET).createSignedUploadUrl(validar(storagePath));
    if (error || !data) throw new Error(`Storage: ${error?.message}`);
    return { url: data.signedUrl, metodo: "PUT", headers: { "Content-Type": mime || "application/octet-stream", "x-upsert": "false" } };
  },
  async salvar(storagePath, bytes, mime) {
    const { error } = await (await supa()).storage.from(BUCKET).upload(validar(storagePath), bytes, { contentType: mime, upsert: false });
    if (error) throw new Error(`Storage: ${error.message}`);
  },
  async ler(storagePath) {
    const { data, error } = await (await supa()).storage.from(BUCKET).download(validar(storagePath));
    if (error || !data) throw new Error(`Storage: ${error?.message ?? "arquivo não encontrado"}`);
    return Buffer.from(await data.arrayBuffer());
  },
  async apagar(paths) {
    if (!paths.length) return;
    const { error } = await (await supa()).storage.from(BUCKET).remove(paths.map(validar));
    if (error) throw new Error(`Storage: ${error.message}`);
  },
};

/** Site de demonstração: cria o bucket privado se ainda não existir (o mesmo de supabase/setup-storage.sql). */
export async function prepararBucket() {
  if (armazenamento.nome !== "supabase") return;
  const s = (await supa()).storage;
  if (!(await s.getBucket(BUCKET)).error) return;
  const { error } = await s.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: 5 * 1024 * 1024,
    allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/octet-stream"],
  });
  if (error) throw new Error(`Storage: ${error.message}`);
}

export const armazenamento: Driver = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? supabase : local;

// Atalhos usados no resto do código
export const salvarArquivo = (p: string, bytes: Uint8Array, mime = "application/pdf") => armazenamento.salvar(p, bytes, mime);
export const lerArquivo = (p: string) => armazenamento.ler(p);
