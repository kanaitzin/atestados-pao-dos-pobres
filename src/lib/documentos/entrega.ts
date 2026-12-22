import "server-only";
import { NextResponse } from "next/server";
import { anexo } from "@/lib/nome-arquivo";
import { exportacaoPorLink, guardarExportacao } from "@/lib/storage";
import type { ArquivoGerado } from "./pacote";

/**
 * Entrega o arquivo gerado. Na Vercel (respostas de até 4,5 MB) ele vai para o armazenamento e
 * o navegador baixa por um link temporário, que a resposta traz num JSON.
 */
export async function entregar(a: ArquivoGerado): Promise<Response> {
  if (exportacaoPorLink()) {
    const url = await guardarExportacao(a.bytes, a.nome);
    return NextResponse.json({ url, nome: a.nome });
  }
  return direto(a);
}

/** Na própria resposta: para arquivos pequenos, sem os documentos dentro. */
export function direto(a: ArquivoGerado): Response {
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
export function falhaAoGerar(erro: unknown): Response {
  const motivo = (erro as Error)?.message?.slice(0, 120) ?? String(erro);
  console.error("[exportacao] falhou:", motivo);
  return NextResponse.json(
    { erro: `Não foi possível preparar o arquivo agora. Espere alguns segundos e tente de novo. (Detalhe técnico: ${motivo})` },
    { status: 503 },
  );
}
