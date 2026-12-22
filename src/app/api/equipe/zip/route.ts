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
import { emLotes } from "@/lib/documentos/anexos";
import { ehCompleto, gerarCompleto, type ArquivoGerado } from "@/lib/documentos/pacote";
import { entregar, falhaAoGerar } from "@/lib/documentos/entrega";

export const maxDuration = 120;

/**
 * POST { ids, mover, formato, ordem, de, ate }: os documentos selecionados, para mandar à empresa.
 *  - pdf_completo, docx_completo, xlsx_completo: relação com os próprios documentos (veja pacote.ts);
 *  - zip: uma pasta por turma, com os arquivos originais e um resumo.csv.
 * Com mover=true, marca como enviado à empresa na mesma operação (retirado_em, no banco).
 */
export async function POST(req: Request) {
  try {
    return await gerar(req);
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}

async function gerar(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  const corpo = (await req.json().catch(() => null)) ?? {};
  const { ids, mover, formato, ordem, de, ate } = corpo as { ids: string[]; mover?: boolean; formato?: string; ordem?: string; de?: string; ate?: string };
  if (!Array.isArray(ids) || !ids.length || ids.length > 300) return NextResponse.json({ erro: "Selecione de 1 a 300 documentos." }, { status: 400 });

  const ordemValida = ordem && ORDENS[ordem] ? ordem : undefined;
  const envios = ordenarEnvios((await enviosPorIds(ids)).filter((e) => e.status === "aceito"), ordemValida);
  if (!envios.length) return NextResponse.json({ erro: "Nenhum documento aceito na seleção." }, { status: 400 });
  const arquivos = envios.flatMap((e) => e.arquivos);
  const nomeBase = nomeDaSelecao(envios, de, ate);

  let gerado: ArquivoGerado;
  if (ehCompleto(formato)) {
    const r = montarRelatorio({
      lista: mover ? "Documentos enviados à empresa" : "Documentos selecionados",
      linhas: envios,
      filtros: ["documentos marcados na tela"],
      notas: ["Depois da relação vem uma cópia de cada documento, na mesma ordem."],
      ordem: rotuloOrdem("retirada", ordemValida),
      geradoPor: u.nome,
      nomeArquivo: nomeBase,
      porEmpresa: porEmpresa(ordemValida),
    });
    gerado = await gerarCompleto(formato, r, envios);
  } else {
    gerado = await zipPorTurma(envios, `${nomeBase}.zip`);
  }

  // Entrega antes de mover: se o arquivo não sair, nada sai de Aceitos
  const resposta = await entregar(gerado);
  await transacao(async (q) => {
    await q("insert into log_acesso (usuario_id, arquivo_id, acao) select $1, unnest($2::uuid[]), $3", [u.id, arquivos.map((a) => a.id), ehCompleto(formato) ? `baixar_${formato}` : "baixar_zip"]);
    if (mover) {
      const movidos = await q<{ id: string }>(
        "update envios set retirado_por = $2, retirado_em = now(), atualizado_em = now() where id = any($1::uuid[]) and status = 'aceito' and retirado_em is null returning id",
        [envios.map((e) => e.id), u.id],
      );
      await q("insert into eventos (envio_id, tipo, usuario_id) select unnest($1::uuid[]), 'retirado', $2", [movidos.map((m) => m.id), u.id]);
    }
  });
  return resposta;
}

/** ZIP com uma pasta por turma, nomes padronizados e um resumo.csv. */
async function zipPorTurma(envios: Awaited<ReturnType<typeof enviosPorIds>>, nome: string): Promise<ArquivoGerado> {
  const caminhos = new Map((await query<{ id: string; storage_path: string }>(
    "select id, storage_path from arquivos where id = any($1::uuid[])", [envios.flatMap((e) => e.arquivos.map((a) => a.id))],
  )).map((r) => [r.id, r.storage_path]));
  // Lê vários arquivos ao mesmo tempo: um por um, 100 documentos levavam minutos
  const conteudo = new Map(await emLotes([...caminhos], async ([id, caminho]) => [id, await lerArquivo(caminho)] as const));
  const zip = new JSZip();
  const csv = [linhaCsv(["Protocolo", "Aprendiz", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", "Recebido em", "No prazo 48h", "Arquivo(s)"])];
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
      const bytes = conteudo.get(a.id);
      if (!bytes) continue;
      const arquivo = `${base}${e.arquivos.length > 1 ? ` (${i + 1})` : ""}.${EXTENSAO[a.mime] ?? "bin"}`;
      zip.file(`${pasta}/${arquivo}`, bytes);
      nomes.push(arquivo);
    }
    csv.push(linhaCsv([
      e.protocolo, e.nome, e.turma ?? "", TURNOS[e.turno ?? ""] ?? "", e.empresa ?? "", e.descricao_outros ? `Outros: ${e.descricao_outros}` : e.tipo,
      formatarData(e.data_inicio), formatarData(e.data_fim), String(diasEntre(e.data_inicio, e.data_fim)),
      e.criado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), e.no_prazo ? "Sim" : "Não", nomes.length ? nomes.join(" | ") : "(arquivo apagado pela retenção)",
    ]));
  }
  zip.file("resumo.csv", "\ufeff" + csv.join("\r\n"));
  return { bytes: await zip.generateAsync({ type: "uint8array", compression: "STORE" }), mime: "application/zip", nome };
}

/** PATCH { ids }: devolve documentos de Enviados à empresa para Aceitos. */
export async function PATCH(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: unknown };
  const ok = (Array.isArray(ids) ? ids : []).filter((i): i is string => typeof i === "string" && /^[0-9a-f-]{36}$/.test(i));
  if (!ok.length) return NextResponse.json({ erro: "Selecione pelo menos um documento." }, { status: 400 });
  await transacao(async (q) => {
    const r = await q<{ id: string }>(
      "update envios set retirado_por = null, retirado_em = null, atualizado_em = now() where id = any($1::uuid[]) and retirado_em is not null returning id",
      [ok],
    );
    await q("insert into eventos (envio_id, tipo, usuario_id) select unnest($1::uuid[]), 'devolvido', $2", [r.map((m) => m.id), u.id]);
  });
  return NextResponse.json({ ok: true });
}
