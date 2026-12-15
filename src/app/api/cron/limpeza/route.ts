import { NextResponse } from "next/server";
import { limparUploadsOrfaos } from "@/lib/limpeza";

/** Chamado pelo Vercel Cron (ver vercel.json), que envia "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) return new Response(null, { status: 401 });
  const apagados = await limparUploadsOrfaos();
  return NextResponse.json({ apagados });
}
