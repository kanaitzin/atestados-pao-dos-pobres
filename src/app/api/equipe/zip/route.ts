import JSZip from "jszip";
import { NextResponse } from "next/server";
import { query, transacao } from "@/lib/db";
import { ORDENS, enviosPorIds, ordenarEnvios, porEmpresa, rotuloOrdem } from "@/lib/consultas";
import { equipeAtual } from "@/lib/sessao";
import { lerArquivo, EXTENSAO } from "@/lib/storage";
import { limparParte, nomeDaSelecao, periodoNoNome } from "@/lib/nome-arquivo";
import { diasEntre, formatarData, TURNOS } from "@/lib/regras";
import { linhaCsv } from "../planilha/csv";
import { montarRelatorio } from "@/lib/documentos/relatorio";
import { ehCompleto, gerarCompleto, type ArquivoGerado } from "@/lib/documentos/pacote";
import { entregar, falhaAoGerar } from "@/lib/documentos/entrega";

export const maxDuration = 120;

/**
 * POST { ids, mover, formato, ordem, de, ate }: os documentos selecionados, para mandar à empresa.
 *  - pdf_completo, docx_completo, xlsx_completo: relação com os próprios documentos (veja pacote.ts);
 *  - zip: uma pasta por turma, com os arquivos originais e um resumo.csv.
 * Com mover=true, marca como retirado na mesma operação: o que foi pego vai para o Arquivo.
 */
export async function POST(req: Request) {
  try {
    return await gerar(req);
  } catch (erro) {
    return falhaAoGerar(erro, "json");
  }
}

async function gerar(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const { ids, mover, formato, ordem, de, ate } = (await req.json()) as { ids: string[]; mover?: boolean; formato?: string; ordem?: string; de?: string; ate?: string };
  if (!Array.isArray(ids) || !ids.length || ids.length > 300) return NextResponse.json({ erro: "Selecione de 1 a 300 documentos." }, { status: 400 });

  const ordemValida = ordem && ORDENS[ordem] ? ordem : undefined;
  const envios = ordenarEnvios((await enviosPorIds(ids)).filter((e) => e.status === "aceito"), ordemValida);
  if (!envios.length) return NextResponse.json({ erro: "Nenhum documento aceito na seleção." }, { status: 400 });
  const arquivos = envios.flatMap((e) => e.arquivos);
  const nomeBase = nomeDaSelecao(envios, de, ate);

  let gerado: ArquivoGerado;
  if (ehCompleto(formato)) {
    const r = montarRelatorio({
      lista: mover ? "Para retirar (documentos retirados agora)" : "Documentos selecionados",
      linhas: envios,
      filtros: [],
      ordem: rotuloOrdem("retirada", ordemValida),
      geradoPor: u.nome,
      nomeArquivo: nomeBase,
      porEmpresa: porEmpresa(ordemValida),
    });
    r.detalhes[1] = "Relação seguida de uma cópia de cada documento, na mesma ordem.";
    gerado = await gerarCompleto(formato, r, envios);
  } else {
    gerado = await zipPorTurma(envios, `${nomeBase}.zip`);
  }

  // Entrega antes de mover: se o arquivo não sair, nada vai para o Arquivo
  const resposta = await entregar(gerado, "json");
  await transacao(async (q) => {
    for (const a of arquivos) await q("insert into log_acesso (usuario_id, arquivo_id, acao) values ($1, $2, $3)", [u.id, a.id, ehCompleto(formato) ? `baixar_${formato}` : "baixar_zip"]);
    if (mover) {
      const movidos = await q<{ id: string }>(
        "update envios set retirado_por = $2, retirado_em = now(), atualizado_em = now() where id = any($1::uuid[]) and status = 'aceito' and retirado_em is null returning id",
        [envios.map((e) => e.id), u.id],
      );
      for (const m of movidos) await q("insert into eventos (envio_id, tipo, usuario_id) values ($1, 'retirado', $2)", [m.id, u.id]);
    }
  });
  return resposta;
}

/** ZIP com uma pasta por turma, nomes padronizados e um resumo.csv. */
async function zipPorTurma(envios: Awaited<ReturnType<typeof enviosPorIds>>, nome: string): Promise<ArquivoGerado> {
  const caminhos = new Map((await query<{ id: string; storage_path: string }>(
    "select id, storage_path from arquivos where id = any($1::uuid[])", [envios.flatMap((e) => e.arquivos.map((a) => a.id))],
  )).map((r) => [r.id, r.storage_path]));
  const zip = new JSZip();
  const csv = [linhaCsv(["Protocolo", "Aprendiz", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", "Enviado em", "No prazo 48h", "Arquivo(s)"])];
  for (const e of envios) {
    const pasta = limparParte(e.turma ?? "", 30) || "Sem turma";
    const base = [
      limparParte(e.nome, 32),
      limparParte(e.descricao_outros ? `Outros ${e.descricao_outros}` : e.tipo, 30),
      limparParte(e.empresa ?? "", 20),
      periodoNoNome(e.data_inicio, e.data_fim),
      e.protocolo,
    ].filter(Boolean).join(" - ");
    const nomes: string[] = [];
    for (const [i, a] of e.arquivos.entries()) {
      const caminho = caminhos.get(a.id);
      if (!caminho) continue;
      const arquivo = `${base}${e.arquivos.length > 1 ? ` (${i + 1})` : ""}.${EXTENSAO[a.mime] ?? "bin"}`;
      zip.file(`${pasta}/${arquivo}`, await lerArquivo(caminho));
      nomes.push(arquivo);
    }
    csv.push(linhaCsv([
      e.protocolo, e.nome, e.turma ?? "", TURNOS[e.turno ?? ""] ?? "", e.empresa ?? "", e.descricao_outros ? `Outros: ${e.descricao_outros}` : e.tipo,
      formatarData(e.data_inicio), formatarData(e.data_fim), String(diasEntre(e.data_inicio, e.data_fim)),
      e.criado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), e.no_prazo ? "Sim" : "Não", nomes.length ? nomes.join(" | ") : "(arquivo apagado pela retenção)",
    ]));
  }
  zip.file("resumo.csv", "\ufeff" + csv.join("\r\n"));
  return { bytes: await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }), mime: "application/zip", nome };
}

/** PATCH { ids }: devolve documentos do Arquivo para "Para retirar". */
export async function PATCH(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const { ids } = (await req.json()) as { ids: string[] };
  const ok = (ids ?? []).filter((i) => /^[0-9a-f-]{36}$/.test(i));
  await transacao(async (q) => {
    const r = await q<{ id: string }>(
      "update envios set retirado_por = null, retirado_em = null, atualizado_em = now() where id = any($1::uuid[]) and retirado_em is not null returning id",
      [ok],
    );
    for (const m of r) await q("insert into eventos (envio_id, tipo, usuario_id) values ($1, 'devolvido', $2)", [m.id, u.id]);
  });
  return NextResponse.json({ ok: true });
}
