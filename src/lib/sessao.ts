import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { query } from "./db";

const COOKIE_APRENDIZ = "sessao_aprendiz";
const COOKIE_EQUIPE = "sessao_equipe";

/**
 * Chave das sessões. A chave padrão só vale no computador de quem desenvolve (banco local, fora da Vercel).
 * Em qualquer outro lugar, sem SESSION_SECRET forte o sistema não sobe: com a chave padrão,
 * qualquer pessoa poderia forjar uma sessão da secretaria.
 */
function segredo() {
  const s = process.env.SESSION_SECRET;
  const local = !process.env.DATABASE_URL && !process.env.VERCEL;
  if (!local && (!s || s.length < 32)) throw new Error("Defina SESSION_SECRET com pelo menos 32 caracteres (openssl rand -hex 32).");
  return new TextEncoder().encode(s || "segredo-somente-para-desenvolvimento-local-0000");
}

async function gravar(nome: string, sub: string, horas: number) {
  const token = await new SignJWT({ sub }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${horas}h`).sign(segredo());
  (await cookies()).set(nome, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: horas * 3600,
  });
}

async function ler(nome: string): Promise<string | null> {
  const token = (await cookies()).get(nome)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, segredo());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Token curto e assinado (ex.: estado do login com Google), guardado em cookie. */
export async function assinarTemporario(dados: Record<string, string>, minutos: number) {
  return new SignJWT(dados).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${minutos}m`).sign(segredo());
}
export async function lerTemporario(token: string | undefined): Promise<Record<string, unknown> | null> {
  if (!token) return null;
  try {
    return (await jwtVerify(token, segredo())).payload;
  } catch {
    return null;
  }
}

export type Aprendiz ={ id: string; nome: string; turma: string | null; empresa: string | null };
export type MembroEquipe = { id: string; nome: string; papel: string; /** Cargo com que assina declarações; nulo = não assina */ assina_como: string | null };

export const entrarComoAprendiz = (id: string) => gravar(COOKIE_APRENDIZ, id, 2);
export const entrarComoEquipe = (id: string) => gravar(COOKIE_EQUIPE, id, 10);
export async function sairAprendiz() { (await cookies()).delete(COOKIE_APRENDIZ); }
export async function sairEquipe() { (await cookies()).delete(COOKIE_EQUIPE); }

// cache(): layout e página conferem a sessão, mas o banco é consultado uma vez só por pedido.
export const aprendizAtual = cache(async (): Promise<Aprendiz | null> => {
  const id = await ler(COOKIE_APRENDIZ);
  if (!id) return null;
  const [a] = await query<Aprendiz>(
    `select a.id, coalesce(a.nome_social, a.nome_completo) as nome, t.nome as turma, e.nome as empresa
       from aprendizes a
       join vinculos_atuais v on v.aprendiz_id = a.id
       left join turmas t on t.id = v.turma_id
       left join empresas e on e.id = v.empresa_id
      where a.id = $1 and a.ativo`,
    [id],
  );
  return a ?? null;
});

export async function exigirAprendiz(): Promise<Aprendiz> {
  const a = await aprendizAtual();
  if (!a) redirect("/entrar");
  return a;
}

export const equipeAtual = cache(async (): Promise<MembroEquipe | null> => {
  const id = await ler(COOKIE_EQUIPE);
  if (!id) return null;
  const [u] = await query<MembroEquipe>("select id, nome, papel, assina_como from usuarios_equipe where id = $1 and ativo", [id]);
  return u ?? null;
});

/**
 * Toda página da equipe precisa chamar esta função (ou exigirAdmin) ela mesma, mesmo que o layout já chame:
 * na navegação interna o Next não executa os layouts de novo, e uma página sem a conferência entregaria
 * os dados a quem não entrou. O teste protecao.test.ts confere isso em todas as páginas.
 */
export async function exigirEquipe(): Promise<MembroEquipe> {
  const u = await equipeAtual();
  if (!u) redirect("/equipe/entrar");
  return u;
}

/** Só administradoras: equipe, auditoria e retenção. */
export async function exigirAdmin(): Promise<MembroEquipe> {
  const u = await exigirEquipe();
  if (u.papel !== "admin") redirect("/equipe/cadastros/aprendizes?erro=" + encodeURIComponent("Só administradoras podem abrir essa área."));
  return u;
}

/**
 * Limite de tentativas ERRADAS de login, guardado no banco (vale para todas as instâncias na Vercel).
 * Por pessoa (CPF ou e-mail): 8 em 15 minutos e 20 em 24 horas. A data de nascimento tem poucas
 * combinações, então o limite diário é o que impede alguém de adivinhá-la ao longo de alguns dias.
 * Por rede (IP): 60 erros em 15 minutos. É alto de propósito: uma turma inteira entra pelo mesmo Wi-Fi.
 */
export type Janela = { minutos: number; maximo: number };
export const LIMITE_PESSOA: Janela[] = [{ minutos: 15, maximo: 8 }, { minutos: 24 * 60, maximo: 20 }];
export const LIMITE_REDE: Janela[] = [{ minutos: 15, maximo: 60 }];

export async function bloqueadoPorTentativas(chave: string, janelas: Janela[] = LIMITE_PESSOA): Promise<boolean> {
  for (const j of janelas) {
    const [{ n }] = await query<{ n: number }>(
      "select count(*)::int as n from tentativas_login where chave = $1 and em > now() - make_interval(mins => $2::int)", [chave, j.minutos]);
    if (n >= j.maximo) return true;
  }
  return false;
}

export async function registrarFalha(...chaves: string[]) {
  for (const chave of chaves) await query("insert into tentativas_login (chave) values ($1)", [chave]);
  // Faxina ocasional para a tabela não crescer sem limite
  if (Math.random() < 0.02) await query("delete from tentativas_login where em < now() - interval '2 days'");
}

/** IP de quem fez o pedido. Na Vercel, x-forwarded-for é preenchido pela própria plataforma. */
export async function ipDoPedido() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** Login certo zera as tentativas daquela chave. */
export async function limparTentativas(chave: string) {
  await query("delete from tentativas_login where chave = $1", [chave]);
}
