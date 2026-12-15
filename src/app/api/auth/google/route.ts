import { NextResponse } from "next/server";
import { COOKIE_GOOGLE, googleConfigurado, iniciarLogin } from "@/lib/google";
import { assinarTemporario } from "@/lib/sessao";

/** Começa o login: guarda estado, nonce e verificador PKCE num cookie assinado de 10 minutos. */
export async function GET(req: Request) {
  const origem = new URL(req.url).origin;
  if (!googleConfigurado()) return NextResponse.redirect(new URL("/equipe/entrar?erro=google-desligado", origem), 303);
  const { url, estado, nonce, verificador } = iniciarLogin(origem);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(COOKIE_GOOGLE, await assinarTemporario({ estado, nonce, verificador }, 10), {
    httpOnly: true,
    sameSite: "lax", // precisa voltar na navegação vinda do Google
    secure: process.env.NODE_ENV === "production" && !origem.startsWith("http://localhost"),
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
