import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { query } from "@/lib/db";
import { COOKIE_GOOGLE, concluirLogin } from "@/lib/google";
import { entrarComoEquipe, lerTemporario } from "@/lib/sessao";

/** Volta do Google: confere o estado, troca o código pelo token e entra se o e-mail for da equipe. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const falhar = (erro: string) => {
    const res = NextResponse.redirect(new URL(`/equipe/entrar?erro=${erro}`, url.origin), 303);
    res.cookies.delete({ name: COOKIE_GOOGLE, path: "/api/auth/google" });
    return res;
  };
  if (url.searchParams.get("error")) return falhar("cancelado");

  const guardado = await lerTemporario((await cookies()).get(COOKIE_GOOGLE)?.value);
  const codigo = url.searchParams.get("code");
  if (!guardado || !codigo || guardado.estado !== url.searchParams.get("state")) return falhar("estado");

  const r = await concluirLogin({ codigo, origem: url.origin, nonce: String(guardado.nonce), verificador: String(guardado.verificador) });
  if ("erro" in r) return falhar(r.erro);

  const [u] = await query<{ id: string }>("select id from usuarios_equipe where lower(email) = $1 and ativo", [r.email]);
  if (!u) return falhar("nao-cadastrado");
  await query("update usuarios_equipe set ultimo_acesso = now() where id = $1", [u.id]);
  await entrarComoEquipe(u.id);
  const res = NextResponse.redirect(new URL("/equipe/triagem", url.origin), 303);
  res.cookies.delete({ name: COOKIE_GOOGLE, path: "/api/auth/google" });
  return res;
}
