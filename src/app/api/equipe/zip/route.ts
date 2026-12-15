import JSZip from "jszip";
import { NextResponse } from "next/server";
import { query, transacao } from "@/lib/db";
import { enviosPorIds } from "@/lib/consultas";
import { equipeAtual } from "@/lib/sessao";
import { lerArquivo, EXTENSAO } from "@/lib/storage";
import { diasEntre, formatarData, hojeEmPortoAlegre, slugArquivo, TURNOS } from "@/lib/regras";
import { linhaCsv } from "../planilha/csv";

/**
 * POST { ids, mover }: monta um ZIP (pasta por turma + resumo.csv).
 * Com mover=true, marca como retirado na mesma operação: o que foi pego vai para o Arquivo.
 */
export async function POST(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const { ids, mover } = (await req.json()) as { ids: string[]; mover?: boolean };
  if (!Array.isArray(ids) || !ids.length || ids.length > 500) return NextResponse.json({ erro: "Selecione de 1 a 500 documentos." }, { status: 400 });

  const envios = (await enviosPorIds(ids)).filter((e) => e.status === "aceito");
  if (!envios.length) return NextResponse.json({ erro: "Nenhum documento aceito na seleção." }, { status: 400 });

  const arquivos = await query<{ id: string; envio_id: string; storage_path: string; mime: string }>(
    "select id, envio_id, storage_path, mime from arquivos where envio_id = any($1::uuid[]) and versao = (select max(versao) from arquivos a2 where a2.envio_id = arquivos.envio_id) order by criado_em",
    [envios.map((e) => e.id)],
  );

  const zip = new JSZip();
  const csv = [linhaCsv(["Protocolo", "Aprendiz", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", "Enviado em", "No prazo 48h", "Arquivo(s)"])];
  for (const e of envios) {
    const pasta = slugArquivo(e.turma ?? "SEM_TURMA");
    const doc = slugArquivo(e.descricao_outros ? `OUTROS ${e.descricao_outros}` : e.tipo);
    const base = `${slugArquivo(e.nome)}_${doc}_${e.data_inicio.slice(8, 10)}-${e.data_inicio.slice(5, 7)}_a_${e.data_fim.slice(8, 10)}-${e.data_fim.slice(5, 7)}_${e.protocolo}`;
    const meus = arquivos.filter((a) => a.envio_id === e.id);
    const nomes: string[] = [];
    for (const [i, a] of meus.entries()) {
      const nome = `${base}${meus.length > 1 ? `_${i + 1}` : ""}.${EXTENSAO[a.mime] ?? "bin"}`;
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
  const conteudo = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });

  await transacao(async (q) => {
    for (const a of arquivos) await q("insert into log_acesso (usuario_id, arquivo_id, acao) values ($1, $2, 'baixar_zip')", [u.id, a.id]);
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
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="atestados_${hojeEmPortoAlegre()}_${envios.length}.zip"`,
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
