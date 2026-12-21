import "server-only";
import { NextResponse } from "next/server";
import { anexo } from "@/lib/nome-arquivo";
import { exportacaoPorLink, guardarExportacao } from "@/lib/storage";
import type { ArquivoGerado } from "./pacote";

/**
 * Entrega o arquivo gerado. Na Vercel (respostas de até 4,5 MB) ele vai para o armazenamento e
 * o navegador baixa por um link temporário: num link da tela, por redirecionamento; num botão
 * que usa fetch, por um JSON com o endereço.
 */
export async function entregar(a: ArquivoGerado, modo: "link" | "json"): Promise<Response> {
  if (exportacaoPorLink()) {
    const url = await guardarExportacao(a.bytes, a.nome);
    return modo === "json" ? NextResponse.json({ url, nome: a.nome }) : NextResponse.redirect(url, 303);
  }
  return new Response(a.bytes as BodyInit, {
    headers: {
      "Content-Type": a.mime,
      "Content-Disposition": anexo(a.nome),
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Quando um arquivo não pôde ser gerado: em vez da tela genérica de erro, uma mensagem clara.
 * O motivo técnico vai para o log da função (sem dados de aprendizes) e, curto, para a mensagem.
 */
export function falhaAoGerar(erro: unknown, modo: "texto" | "json"): Response {
  const motivo = (erro as Error)?.message?.slice(0, 120) ?? String(erro);
  console.error("[exportacao] falhou:", motivo);
  const texto = `Não foi possível preparar o arquivo agora. Espere alguns segundos e tente de novo. (Detalhe técnico: ${motivo})`;
  return modo === "json"
    ? NextResponse.json({ erro: texto }, { status: 503 })
    : new Response(texto, { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
