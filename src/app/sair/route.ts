import { NextResponse } from "next/server";
import { sairAprendiz, sairEquipe } from "@/lib/sessao";

export async function POST(req: Request) {
  const quem = new URL(req.url).searchParams.get("quem");
  if (quem === "equipe") {
    await sairEquipe();
    return NextResponse.redirect(new URL("/equipe/entrar", req.url), 303);
  }
  await sairAprendiz();
  return NextResponse.redirect(new URL("/", req.url), 303);
}
