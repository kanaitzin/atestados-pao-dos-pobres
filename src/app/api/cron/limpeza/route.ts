import { NextResponse } from "next/server";
import { limparUploadsOrfaos } from "@/lib/limpeza";
import { expurgar, expurgoAutomatico, mesesDeRetencao } from "@/lib/retencao";
import { limparExportacoes } from "@/lib/storage";

/** Chamado pelo Vercel Cron (ver vercel.json), que envia "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) return new Response(null, { status: 401 });
  // Uma limpeza que falha não impede as outras; o erro fica no log e na resposta.
  const apagados = await limparUploadsOrfaos().catch((e: Error) => { console.error("[limpeza] uploads:", e.message); return null; });
  const exportacoes = await limparExportacoes().catch(() => 0);
  const expurgo = expurgoAutomatico() ? await expurgar(mesesDeRetencao()!, null) : null;
  return NextResponse.json({ apagados, exportacoes, expurgo: expurgo && { envios: expurgo.envios, arquivos: expurgo.arquivos } });
}
