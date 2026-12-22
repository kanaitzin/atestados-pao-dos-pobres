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
/** Repete uma operação do Storage que falhou (até 3 vezes, com pausas curtas). Ler e enviar o mesmo arquivo de novo não tem efeito colateral. */
async function tentarDeNovo<T>(fn: () => Promise<T>, vezes = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (erro) {
      if (i >= vezes) throw erro;
      await new Promise((r) => setTimeout(r, 300 * i));
    }
  }
}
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
    // Com muitos arquivos de uma vez (relatórios com os documentos), uma leitura pode falhar por um instante
    return tentarDeNovo(async () => {
      const { data, error } = await (await supa()).storage.from(BUCKET).download(validar(storagePath));
      if (error || !data) throw new Error(`Storage: ${error?.message ?? "arquivo não encontrado"}`);
      return Buffer.from(await data.arrayBuffer());
    });
  },
  async apagar(paths) {
    if (!paths.length) return;
    const { error } = await (await supa()).storage.from(BUCKET).remove(paths.map(validar));
    if (error) throw new Error(`Storage: ${error.message}`);
  },
};

/**
 * Só no site de demonstração: apaga todos os arquivos do bucket de atestados, para recomeçar os dados fictícios.
 * Nunca roda no site de verdade.
 */
export async function esvaziarBucketDaDemonstracao(): Promise<number> {
  if (process.env.DEMONSTRACAO !== "true") throw new Error("Só no site de demonstração.");
  if (armazenamento.nome !== "supabase") return 0;
  const s = (await supa()).storage.from(BUCKET);
  let total = 0;
  for (let volta = 0; volta < 50; volta++) {
    const { data, error } = await s.list("", { limit: 1000 });
    if (error) throw new Error(`Storage: ${error.message}`);
    const nomes = (data ?? []).filter((o) => o.id).map((o) => o.name); // pastas vêm sem id
    if (!nomes.length) break;
    for (let i = 0; i < nomes.length; i += 100) {
      const r = await s.remove(nomes.slice(i, i + 100));
      if (r.error) throw new Error(`Storage: ${r.error.message}`);
    }
    total += nomes.length;
  }
  return total;
}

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

// ---------- exportações grandes ----------
// A Vercel só entrega respostas de até 4,5 MB. Relatórios com os documentos passam disso:
// o servidor guarda o arquivo num bucket privado e o navegador baixa por um link que vale 10 minutos.
// Os arquivos com mais de 30 minutos são apagados a cada nova exportação, quando alguém da equipe abre uma tela
// e na limpeza diária. Sem ninguém usando o site, ficam até a limpeza do dia, já sem link que funcione.
const BUCKET_EXPORTACOES = process.env.SUPABASE_BUCKET_EXPORTACOES || "exportacoes";
const VALIDADE_LINK_S = 10 * 60;
const GUARDA_MS = 30 * 60 * 1000;

/** Só no Supabase: no computador de desenvolvimento a resposta vai direto, sem limite de tamanho. */
export const exportacaoPorLink = () => armazenamento.nome === "supabase";

export async function guardarExportacao(bytes: Uint8Array, nome: string): Promise<string> {
  const s = (await supa()).storage;
  // Cada tentativa usa um caminho novo: se a anterior subiu mas a resposta se perdeu, não há conflito
  const data = await tentarDeNovo(async () => {
    const caminho = `${crypto.randomUUID()}.bin`;
    const enviar = () => s.from(BUCKET_EXPORTACOES).upload(caminho, bytes, { contentType: "application/octet-stream", upsert: false });
    let { error } = await enviar();
    if (error && /bucket not found|not found/i.test(error.message)) {
      // Primeira exportação: cria o bucket privado (até 50 MB por arquivo, o máximo do plano gratuito)
      const criado = await s.createBucket(BUCKET_EXPORTACOES, { public: false, fileSizeLimit: 50 * 1024 * 1024 });
      if (criado.error && !/already exists/i.test(criado.error.message)) throw new Error(`Storage: ${criado.error.message}`);
      ({ error } = await enviar());
    }
    if (error) throw new Error(`Storage: ${error.message}`);
    const assinado = await s.from(BUCKET_EXPORTACOES).createSignedUrl(caminho, VALIDADE_LINK_S);
    if (assinado.error || !assinado.data) throw new Error(`Storage: ${assinado.error?.message}`);
    return assinado.data;
  });
  await limparExportacoes().catch(() => {});
  // O nome vai aqui, e não na opção "download": a biblioteca codifica duas vezes e "Clínica" chegaria como "Cl%C3%ADnica"
  return `${data.signedUrl}&download=${encodeURIComponent(nome)}`;
}

let ultimaLimpeza = 0;
/** Enquanto a equipe usa o site, apaga as exportações vencidas (no máximo uma vez a cada 10 minutos por cópia do site). */
export async function limparExportacoesDeVezEmQuando() {
  if (!exportacaoPorLink() || Date.now() - ultimaLimpeza < 10 * 60 * 1000) return;
  ultimaLimpeza = Date.now();
  await limparExportacoes().catch((e: Error) => console.error("[limpeza] exportações:", e.message));
}

/** Apaga as exportações com mais de 30 minutos. */
export async function limparExportacoes() {
  if (!exportacaoPorLink()) return 0;
  const s = (await supa()).storage.from(BUCKET_EXPORTACOES);
  const { data, error } = await s.list("", { limit: 1000 });
  if (error || !data) return 0;
  const velhos = data.filter((o) => o.created_at && Date.now() - Date.parse(o.created_at) > GUARDA_MS).map((o) => o.name);
  if (velhos.length) await s.remove(velhos);
  return velhos.length;
}
