import { NextResponse } from "next/server";
import { registrar } from "@/lib/auditoria";
import { query } from "@/lib/db";
import { FALTA, TITULOS, validarIntervalo, type Declaracao } from "@/lib/declaracao";
import { comparecimentoDe, declaracaoDe, emitidaPorId, emitir, faltasDe, type Emissao } from "@/lib/declaracao-servidor";
import { declaracaoPdf } from "@/lib/documentos/declaracao-pdf";
import { direto, falhaAoGerar } from "@/lib/documentos/entrega";
import { enderecoDoSite } from "@/lib/endereco-site";
import { limparParte } from "@/lib/nome-arquivo";
import { aprendizAtual, equipeAtual, type MembroEquipe } from "@/lib/sessao";

const recusar = (erro: string, status: number) => NextResponse.json({ erro }, { status });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function entregarPdf(d: Declaracao, emissao: Emissao, equipe: MembroEquipe | null) {
  const bytes = await declaracaoPdf(d, { ...emissao, site: await enderecoDoSite() });
  const titulo = TITULOS[d.tipo];
  if (equipe) await registrar({ usuarioId: equipe.id, entidade: "download", acao: "baixar", depois: { lista: titulo, nome: d.dados.nome, formato: "pdf", codigo: emissao.codigo } });
  return direto({ bytes, mime: "application/pdf", nome: `${titulo} - ${limparParte(d.dados.nome, 60)}.pdf` });
}

/**
 * Declarações em PDF. O aprendiz baixa só as dele; a equipe diz de quem: ?aprendiz=<id>.
 *  - sem tipo: matrícula;
 *  - tipo=faltas&de=…&ate=…: faltas justificadas;
 *  - id=<id>: uma já emitida, igual à primeira vez.
 */
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams;
    const pedido = p.get("aprendiz");
    const equipe = pedido === null ? null : await equipeAtual();
    const id = pedido === null ? (await aprendizAtual())?.id : equipe && pedido;
    if (!id) return recusar("Sessão expirada. Entre de novo.", 401);
    if (!UUID.test(id) || !(await query("select 1 from aprendizes where id = $1", [id])).length) return recusar("Aprendiz não encontrado.", 404);

    if (p.has("id")) {
      const e = UUID.test(p.get("id")!) ? await emitidaPorId(p.get("id")!) : null;
      if (!e || e.aprendizId !== id) return recusar("Declaração não encontrada.", 404);
      return await entregarPdf(e.declaracao, e.emissao, equipe);
    }
    let d: Declaracao;
    if (p.get("tipo") === "faltas") {
      const de = p.get("de"), ate = p.get("ate");
      const erro = validarIntervalo(de, ate);
      if (erro) return recusar(erro, 400);
      const r = await faltasDe(id, de!, ate!);
      if ("erro" in r) return recusar(r.erro, 409);
      d = { tipo: "faltas", dados: r.dados };
    } else {
      const r = await declaracaoDe(id);
      if ("falta" in r) return recusar(FALTA[equipe ? "equipe" : "aprendiz"][r.falta], 409);
      d = { tipo: "matricula", dados: r.dados };
    }
    return await entregarPdf(d, await emitir(id, d, equipe?.id ?? null), equipe);
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}

/**
 * Declaração de comparecimento: só a equipe, porque é ela quem atesta que a pessoa esteve lá.
 * É POST com JSON de propósito: um link mandado por outra pessoa não consegue emitir uma.
 */
export async function POST(req: Request) {
  try {
    const equipe = await equipeAtual();
    if (!equipe) return recusar("Sessão expirada. Entre de novo.", 401);
    if (!req.headers.get("content-type")?.startsWith("application/json")) return recusar("Pedido inválido.", 415);
    const c = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const id = c && typeof c === "object" ? String(c.aprendiz ?? "") : "";
    if (!UUID.test(id)) return recusar("Aprendiz não encontrado.", 404);
    const r = await comparecimentoDe(id, c!);
    if ("erro" in r) return recusar(r.erro, 400);
    const d: Declaracao = { tipo: "comparecimento", dados: r.dados };
    return await entregarPdf(d, await emitir(id, d, equipe.id), equipe);
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}
