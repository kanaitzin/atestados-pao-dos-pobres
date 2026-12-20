import { NextResponse } from "next/server";
import { limparUploadsOrfaos } from "@/lib/limpeza";
import { expurgar, expurgoAutomatico, mesesDeRetencao } from "@/lib/retencao";
import { limparExportacoes } from "@/lib/storage";

/** Chamado pelo Vercel Cron (ver vercel.json), que envia "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) return new Response(null, { status: 401 });
  const apagados = await limparUploadsOrfaos();
  const exportacoes = await limparExportacoes().catch(() => 0);
  const expurgo = expurgoAutomatico() ? await expurgar(mesesDeRetencao()!, null) : null;
  return NextResponse.json({ apagados, exportacoes, expurgo: expurgo && { envios: expurgo.envios, arquivos: expurgo.arquivos } });
}
