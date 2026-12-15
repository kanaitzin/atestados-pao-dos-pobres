import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * Login da equipe com Google (OpenID Connect, fluxo "authorization code" com PKCE).
 * Quem pode entrar: e-mail verificado, do domínio da Fundação (se GOOGLE_DOMINIO estiver definido)
 * e cadastrado e ativo em usuarios_equipe. Conta Google sozinha não dá acesso.
 *
 * As variáveis GOOGLE_*_URL e GOOGLE_ISSUER só existem para testes com um provedor simulado.
 */
const cfg = () => ({
  clientId: process.env.GOOGLE_CLIENT_ID ?? "",
  clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  dominio: process.env.GOOGLE_DOMINIO?.trim().toLowerCase() || null,
  authUrl: process.env.GOOGLE_AUTH_URL || "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: process.env.GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token",
  jwksUrl: process.env.GOOGLE_JWKS_URL || "https://www.googleapis.com/oauth2/v3/certs",
  issuers: process.env.GOOGLE_ISSUER ? [process.env.GOOGLE_ISSUER] : ["https://accounts.google.com", "accounts.google.com"],
});

export const COOKIE_GOOGLE = "login_google";

export const googleConfigurado =() => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const soGoogle = () => googleConfigurado() && process.env.EQUIPE_SO_GOOGLE === "true";

export function urlDeRetorno(origem: string) {
  return `${(process.env.APP_URL || origem).replace(/\/$/, "")}/api/auth/google/callback`;
}

const b64url = (b: Buffer) => b.toString("base64url");

/** Monta a URL de login do Google e os segredos que precisam voltar no retorno. */
export function iniciarLogin(origem: string) {
  const c = cfg();
  const estado = b64url(randomBytes(24));
  const nonce = b64url(randomBytes(24));
  const verificador = b64url(randomBytes(48));
  const desafio = b64url(createHash("sha256").update(verificador).digest());
  const url = new URL(c.authUrl);
  url.search = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: urlDeRetorno(origem),
    response_type: "code",
    scope: "openid email profile",
    state: estado,
    nonce,
    code_challenge: desafio,
    code_challenge_method: "S256",
    prompt: "select_account",
    ...(c.dominio ? { hd: c.dominio } : {}),
  }).toString();
  return { url: url.toString(), estado, nonce, verificador };
}

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;
let jwksDe = "";

export type ErroGoogle = "cancelado" | "estado" | "token" | "assinatura" | "email" | "dominio";

/** Troca o código pelo id_token e confere tudo. Devolve o e-mail verificado ou o motivo da recusa. */
export async function concluirLogin(p: { codigo: string; origem: string; nonce: string; verificador: string }): Promise<{ email: string } | { erro: ErroGoogle }> {
  const c = cfg();
  const r = await fetch(c.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: p.codigo,
      client_id: c.clientId,
      client_secret: c.clientSecret,
      redirect_uri: urlDeRetorno(p.origem),
      grant_type: "authorization_code",
      code_verifier: p.verificador,
    }),
  }).catch(() => null);
  const corpo = r?.ok ? ((await r.json()) as { id_token?: string }) : null;
  if (!corpo?.id_token) return { erro: "token" };

  if (!jwks || jwksDe !== c.jwksUrl) {
    jwks = createRemoteJWKSet(new URL(c.jwksUrl));
    jwksDe = c.jwksUrl;
  }
  let dados: Record<string, unknown>;
  try {
    ({ payload: dados } = await jwtVerify(corpo.id_token, jwks, { issuer: c.issuers, audience: c.clientId }));
  } catch {
    return { erro: "assinatura" };
  }
  if (dados.nonce !== p.nonce) return { erro: "assinatura" };
  const email = typeof dados.email === "string" ? dados.email.toLowerCase() : "";
  if (!email || dados.email_verified !== true) return { erro: "email" };
  // hd só vem em contas do Google Workspace: garante que é conta institucional, não Gmail pessoal.
  if (c.dominio && (dados.hd !== c.dominio || !email.endsWith(`@${c.dominio}`))) return { erro: "dominio" };
  return { email };
}
