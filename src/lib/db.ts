import "server-only";
import fs from "node:fs";
import path from "node:path";
import { emDemonstracao } from "./demo";
import { comNovaTentativa } from "./nova-tentativa";

/**
 * Camada fina sobre SQL puro, igual para os dois bancos:
 *  - sem DATABASE_URL → PGlite (Postgres embutido em .data/), com dados fictícios
 *  - com DATABASE_URL → Postgres do Supabase
 * Datas (tipo date) voltam sempre como texto "AAAA-MM-DD" para evitar erro de fuso.
 */
export type Q = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
type Db = { query: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T> };

const DATE_OID = 1082;
/**
 * Versão dos dados fictícios do site de demonstração. Aumente quando mudar os exemplos em seed.ts:
 * na próxima visita, o site de demonstração apaga tudo e recomeça com os novos (só com DEMONSTRACAO=true).
 * 2 = fotos de celular, frente e verso e PDFs (20/12/2026).
 */
export const VERSAO_DADOS_DEMONSTRACAO = 2;
const globalDb = globalThis as unknown as { __db?: Promise<Db> };

async function criarPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  // PASTA_DADOS: os testes usam uma pasta própria, sem mexer no banco local de quem desenvolve
  const dir = path.join(process.env.PASTA_DADOS || path.join(process.cwd(), ".data"), "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const pg = new PGlite(dir, { parsers: { [DATE_OID]: (v: string) => v } });
  const query: Q = async (sql, params) => (await pg.query(sql, params as unknown[])).rows as never;
  return {
    query,
    tx: (fn) => pg.transaction((t) => fn(async (sql, params) => (await t.query(sql, params as unknown[])).rows as never)),
  };
}

/** Pooler em modo transação: no Supabase, é o endereço com a porta 6543. */
export function modoTransacao(url: string) {
  try {
    return new URL(url).port === "6543";
  } catch {
    return false;
  }
}

async function criarPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  // SSL obrigatório, exceto num Postgres na própria máquina (testes).
  const local = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url);
  const sql = postgres(url, {
    ssl: local ? false : "require",
    // Na Vercel cada instância abre as suas conexões. O endereço recomendado é o "Transaction pooler"
    // do Supabase (porta 6543), que divide poucas conexões do banco entre muitas instâncias; nele não
    // existem comandos preparados. O "Session pooler" (5432) também funciona, mas esgota as vagas do
    // plano gratuito quando a Vercel abre várias instâncias juntas (o site responde "Algo deu errado").
    prepare: !modoTransacao(url),
    // Uma conexão por cópia do site: o Session pooler gratuito tem 15 vagas para todas as cópias juntas.
    max: Number(process.env.BANCO_MAX_CONEXOES) || (process.env.VERCEL ? 1 : 5),
    // Conexão parada por 5 segundos é fechada e devolve a vaga ao pooler.
    idle_timeout: process.env.VERCEL ? 5 : undefined,
    types: { date: { to: DATE_OID, from: [DATE_OID], serialize: (x: string) => x, parse: (x: string) => x } },
  });
  if (process.env.VERCEL) {
    // A Vercel congela a cópia do site logo depois de responder, e uma cópia congelada não fecha nada:
    // as conexões ficavam presas e, somadas, esgotavam as vagas do banco por vários minutos.
    // Isto mantém a cópia acordada até as conexões paradas serem fechadas.
    const { attachDatabasePool } = await import("@vercel/functions");
    attachDatabasePool(sql);
  }
  const query: Q = async (text, params) => (await sql.unsafe(text, (params ?? []) as never[])) as never;
  return {
    query,
    tx: (fn) => sql.begin((t) => fn(async (text, params) => (await t.unsafe(text, (params ?? []) as never[])) as never)) as never,
  };
}

/** Aplica todas as migrations (são idempotentes), comando por comando. */
async function aplicarMigrations(q: Q) {
  const pasta = path.join(process.cwd(), "supabase/migrations");
  for (const arquivo of fs.readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = fs.readFileSync(path.join(pasta, arquivo), "utf8").replace(/^--.*$/gm, "");
    for (const stmt of sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) await q(stmt);
  }
}

async function iniciar(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const db = url ? await criarPostgres(url) : await criarPglite();
  if (url && emDemonstracao()) {
    // Site de demonstração: monta o banco vazio sozinho. O bloqueio evita que duas instâncias
    // da Vercel, acordando juntas, criem os dados fictícios duas vezes.
    await db.tx(async (q) => {
      await q("select pg_advisory_xact_lock(2026121501)");
      await aplicarMigrations(q);
      // Versão dos dados fictícios: quando os exemplos mudam (VERSAO_DADOS_DEMONSTRACAO), o site recomeça sozinho
      // com os novos, uma vez só. Tabela só do site de demonstração, sem acesso pela API do Supabase (RLS ligado).
      await q("create table if not exists demonstracao (versao int not null)");
      await q("alter table demonstracao enable row level security");
      const [v] = await q<{ versao: number }>("select max(versao)::int as versao from demonstracao");
      const [{ n }] = await q<{ n: number }>("select count(*)::int as n from cursos");
      if (n === 0 || (v?.versao ?? 0) < VERSAO_DADOS_DEMONSTRACAO) {
        const { prepararBucket, esvaziarBucketDaDemonstracao } = await import("./storage");
        if (n > 0) {
          console.info("[demonstração] recomeçando com os dados fictícios novos");
          await esvaziarBucketDaDemonstracao();
          const [{ tabelas }] = await q<{ tabelas: string | null }>(
            "select string_agg(format('%I.%I', schemaname, tablename), ', ') as tabelas from pg_tables where schemaname = 'public' and tablename <> 'demonstracao'");
          if (tabelas) await q(`truncate ${tabelas} restart identity cascade`);
          await q("alter sequence if exists envios_protocolo_seq restart");
        }
        await prepararBucket();
        const { semear } = await import("./seed");
        await semear(q);
        await q("delete from demonstracao");
        await q("insert into demonstracao (versao) values ($1)", [VERSAO_DADOS_DEMONSTRACAO]);
      }
    });
  } else if (url && process.env.SEMEAR_DEMO === "true" && process.env.VERCEL_ENV !== "production") {
    // Postgres de teste com dados fictícios: só com SEMEAR_DEMO=true e nunca na produção da Vercel.
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from cursos");
    if (n === 0) {
      const { semear } = await import("./seed");
      await semear(db.query);
    }
  }
  if (!url) {
    // Banco local: aplica as migrations. No Supabase, rode-as no SQL Editor (docs/PUBLICAR.md).
    await aplicarMigrations(db.query);
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from cursos");
    if (n === 0) {
      const { semear } = await import("./seed");
      await semear(db.query);
    }
  }
  return db;
}

function db(): Promise<Db> {
  // O build nunca toca no banco: abrir o PGlite em vários processos juntos corrompe a pasta .data,
  // e no Postgres o site de demonstração seria montado antes da hora (com o Storage errado).
  if (process.env.NEXT_PHASE === "phase-production-build") {
    throw new Error("Banco não disponível durante o build.");
  }
  // Se a primeira conexão falhar (banco pausado, vagas esgotadas), não guarda a falha:
  // o próximo pedido tenta de novo, em vez de a instância ficar quebrada até reiniciar.
  globalDb.__db ??= iniciar().catch((erro) => {
    console.error("[db] falha ao iniciar o banco:", (erro as Error).message);
    globalDb.__db = undefined;
    throw erro;
  });
  return globalDb.__db;
}

export const query: Q = (sql, params) => comNovaTentativa(async () => (await db()).query(sql, params));
// A transação só é repetida se falhou antes de começar (ao pegar a conexão), nunca no meio.
export const transacao = <T,>(fn: (q: Q) => Promise<T>) =>
  comNovaTentativa(async (comecou) => (await db()).tx((q) => { comecou(); return fn(q); }));
