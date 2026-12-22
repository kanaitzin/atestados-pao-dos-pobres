import { NextResponse } from "next/server";
import { registrar } from "@/lib/auditoria";
import { query } from "@/lib/db";
import { FALTA } from "@/lib/declaracao";
import { declaracaoDe, emitir } from "@/lib/declaracao-servidor";
import { declaracaoPdf } from "@/lib/documentos/declaracao-pdf";
import { direto, falhaAoGerar } from "@/lib/documentos/entrega";
import { enderecoDoSite } from "@/lib/endereco-site";
import { limparParte } from "@/lib/nome-arquivo";
import { aprendizAtual, equipeAtual } from "@/lib/sessao";

const recusar = (erro: string, status: number) => NextResponse.json({ erro }, { status });

/** Declaração de matrícula em PDF. O aprendiz baixa só a dele; a equipe diz de quem: ?aprendiz=<id>. */
export async function GET(req: Request) {
  try {
    const pedido = new URL(req.url).searchParams.get("aprendiz");
    const equipe = pedido === null ? null : await equipeAtual();
    const id = pedido === null ? (await aprendizAtual())?.id : equipe && pedido;
    if (!id) return recusar("Sessão expirada. Entre de novo.", 401);
    if (!/^[0-9a-f-]{36}$/.test(id) || !(await query("select 1 from aprendizes where id = $1", [id])).length) return recusar("Aprendiz não encontrado.", 404);
    const r = await declaracaoDe(id);
    if ("falta" in r) return recusar(FALTA[equipe ? "equipe" : "aprendiz"][r.falta], 409);
    const emissao = await emitir(id, r.dados, equipe?.id ?? null);
    const bytes = await declaracaoPdf(r.dados, { ...emissao, site: await enderecoDoSite() });
    if (equipe) await registrar({ usuarioId: equipe.id, entidade: "download", acao: "baixar", depois: { lista: "Declaração de matrícula", nome: r.dados.nome, formato: "pdf" } });
    return direto({ bytes, mime: "application/pdf", nome: `Declaração de matrícula - ${limparParte(r.dados.nome, 60)}.pdf` });
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}
