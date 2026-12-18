import JSZip from "jszip";
import { NextResponse } from "next/server";
import { query, transacao } from "@/lib/db";
import { enviosPorIds } from "@/lib/consultas";
import { equipeAtual } from "@/lib/sessao";
import { lerArquivo, EXTENSAO } from "@/lib/storage";
import { anexo, limparParte, nomeDaSelecao, periodoNoNome } from "@/lib/nome-arquivo";
import { diasEntre, formatarData, TURNOS } from "@/lib/regras";
import { linhaCsv } from "../planilha/csv";
import { montarRelatorio } from "@/lib/documentos/relatorio";
import { dossiePdf } from "@/lib/documentos/pdf";
import { ORDENS, rotuloOrdem, type LinhaEnvio } from "@/lib/consultas";

const NOMES = new Intl.Collator("pt-BR", { sensitivity: "base" });
function ordenar(envios: LinhaEnvio[], ordem?: string) {
  if (ordem === "nome") return [...envios].sort((a, b) => NOMES.compare(a.nome, b.nome) || a.data_inicio.localeCompare(b.data_inicio));
  if (ordem === "antigos") return [...envios].sort((a, b) => +a.criado_em - +b.criado_em);
  if (ordem === "recentes") return [...envios].sort((a, b) => +b.criado_em - +a.criado_em);
  return envios; // padrão: por turma e nome
}

/**
 * POST { ids, mover, formato, ordem }: monta um ZIP (pasta por turma + resumo.csv) ou,
 * com formato "pdf", um PDF único: a relação no padrão ABNT seguida dos próprios atestados.
 * Com mover=true, marca como retirado na mesma operação: o que foi pego vai para o Arquivo.
 */
export async function POST(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const { ids, mover, formato, ordem, de, ate } = (await req.json()) as { ids: string[]; mover?: boolean; formato?: string; ordem?: string; de?: string; ate?: string };
  if (!Array.isArray(ids) || !ids.length || ids.length > 500) return NextResponse.json({ erro: "Selecione de 1 a 500 documentos." }, { status: 400 });

  const envios = ordenar((await enviosPorIds(ids)).filter((e) => e.status === "aceito"), ordem && ORDENS[ordem] ? ordem : undefined);
  if (!envios.length) return NextResponse.json({ erro: "Nenhum documento aceito na seleção." }, { status: 400 });

  const arquivos = await query<{ id: string; envio_id: string; storage_path: string; mime: string }>(
    "select id, envio_id, storage_path, mime from arquivos where envio_id = any($1::uuid[]) and versao = (select max(versao) from arquivos a2 where a2.envio_id = arquivos.envio_id) order by criado_em",
    [envios.map((e) => e.id)],
  );

  let conteudo: Uint8Array;
  let tipo = "application/zip";
  const nomeBase = nomeDaSelecao(envios, de, ate);
  let nomeArquivo = `${nomeBase}.zip`;
  if (formato === "pdf") {
    const r = montarRelatorio({
      lista: mover ? "Para retirar (documentos retirados agora)" : "Documentos selecionados",
      linhas: envios,
      filtros: [],
      ordem: ordem && ORDENS[ordem] ? ORDENS[ordem] : rotuloOrdem("retirada"),
      geradoPor: u.nome,
      nomeArquivo: nomeBase,
    });
    r.detalhes[1] = "Relação seguida de uma cópia de cada documento, na mesma ordem.";
    const anexos = [];
    for (const [i, e] of envios.entries()) {
      const meus = arquivos.filter((a) => a.envio_id === e.id);
      anexos.push({
        titulo: `${i + 1}. ${e.nome}, ${e.descricao_outros ? `Outros: ${e.descricao_outros}` : e.tipo}, ${formatarData(e.data_inicio)}${e.data_fim !== e.data_inicio ? ` a ${formatarData(e.data_fim)}` : ""} (protocolo ${e.protocolo})`,
        arquivos: await Promise.all(meus.map(async (a) => ({ mime: a.mime, bytes: new Uint8Array(await lerArquivo(a.storage_path)) }))),
      });
    }
    conteudo = await dossiePdf(r, anexos);
    tipo = "application/pdf";
    nomeArquivo = `${r.nomeArquivo}.pdf`;
  } else {
    const zip = new JSZip();
    const csv = [linhaCsv(["Protocolo", "Aprendiz", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", "Enviado em", "No prazo 48h", "Arquivo(s)"])];
    for (const e of envios) {
      const pasta = limparParte(e.turma ?? "", 30) || "Sem turma";
      const base = [
        limparParte(e.nome, 35),
        limparParte(e.descricao_outros ? `Outros ${e.descricao_outros}` : e.tipo, 22),
        limparParte(e.empresa ?? "", 20),
        periodoNoNome(e.data_inicio, e.data_fim),
        e.protocolo,
      ].filter(Boolean).join(" - ");
      const meus = arquivos.filter((a) => a.envio_id === e.id);
      const nomes: string[] = [];
      for (const [i, a] of meus.entries()) {
        const nome = `${base}${meus.length > 1 ? ` (${i + 1})` : ""}.${EXTENSAO[a.mime] ?? "bin"}`;
        zip.file(`${pasta}/${nome}`, await lerArquivo(a.storage_path));
        nomes.push(nome);
      }
      csv.push(linhaCsv([
        e.protocolo, e.nome, e.turma ?? "", TURNOS[e.turno ?? ""] ?? "", e.empresa ?? "", e.descricao_outros ? `Outros: ${e.descricao_outros}` : e.tipo,
        formatarData(e.data_inicio), formatarData(e.data_fim), String(diasEntre(e.data_inicio, e.data_fim)),
        e.criado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), e.no_prazo ? "Sim" : "Não", nomes.length ? nomes.join(" | ") : "(arquivo apagado pela retenção)",
      ]));
    }
    zip.file("resumo.csv", "﻿" + csv.join("\r\n"));
    conteudo = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  await transacao(async (q) => {
    for (const a of arquivos) await q("insert into log_acesso (usuario_id, arquivo_id, acao) values ($1, $2, $3)", [u.id, a.id, formato === "pdf" ? "baixar_pdf" : "baixar_zip"]);
    if (mover) {
      const movidos = await q<{ id: string }>(
        "update envios set retirado_por = $2, retirado_em = now(), atualizado_em = now() where id = any($1::uuid[]) and status = 'aceito' and retirado_em is null returning id",
        [envios.map((e) => e.id), u.id],
      );
      for (const m of movidos) await q("insert into eventos (envio_id, tipo, usuario_id) values ($1, 'retirado', $2)", [m.id, u.id]);
    }
  });

  return new Response(conteudo as BodyInit, {
    headers: {
      "Content-Type": tipo,
      "Content-Disposition": anexo(nomeArquivo),
      "Cache-Control": "no-store",
    },
  });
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
