import { NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/cron";
import { enviarLembretes } from "@/lib/lembretes";

export const maxDuration = 120;

/** Todo dia às 10h de Porto Alegre (13h UTC), num horário em que o celular do aprendiz pode tocar. */
export async function GET(req: Request) {
  if (!cronAutorizado(req)) return new Response(null, { status: 401 });
  try {
    return NextResponse.json(await enviarLembretes());
  } catch (e) {
    console.error("[lembretes] falhou:", (e as Error).message);
    return NextResponse.json({ erro: "Não foi possível enviar os lembretes." }, { status: 500 });
  }
}
