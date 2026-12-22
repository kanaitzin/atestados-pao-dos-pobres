import { NextResponse } from "next/server";
import { VISOES, listarEnvios, opcoesFiltro, porEmpresa, rotuloOrdem, type Filtros, type LinhaEnvio, type Visao } from "@/lib/consultas";
import { query } from "@/lib/db";
import { equipeAtual } from "@/lib/sessao";
import { anexo, montarNome, periodoNoNome } from "@/lib/nome-arquivo";
import { STATUS, TURNOS, dataValida, diasEntre, diasPorMes, formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { montarRelatorio } from "@/lib/documentos/relatorio";
import { relatorioXlsx } from "@/lib/documentos/xlsx";
import { relatorioDocx } from "@/lib/documentos/docx";
import { relatorioPdf } from "@/lib/documentos/pdf";
import { linhaCsv } from "./csv";
import { ehCompleto, gerarCompleto } from "@/lib/documentos/pacote";
import { entregar, falhaAoGerar } from "@/lib/documentos/entrega";

// Relatórios com os documentos levam alguns segundos a mais
export const maxDuration = 120;
/** Acima disso, o relatório com os documentos fica pesado demais para um e-mail: melhor filtrar. */
export const MAX_COMPLETO = 300;

const TIPOS = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
} as const;

type Opcoes = Awaited<ReturnType<typeof opcoesFiltro>>;
const nome = (lista: { id: string; nome: string }[], id?: string) => lista.find((x) => x.id === id)?.nome;

/** Nome do arquivo com a lista, os filtros escolhidos e o período. Sem período, leva a data de hoje. */
function nomeDaLista(visao: Visao, f: Filtros, o: Opcoes) {
  const turma = nome(o.turmas, f.turma);
  const hoje = hojeEmPortoAlegre();
  return montarNome([
    VISOES[visao].titulo,
    nome(o.empresas, f.empresa),
    turma ?? nome(o.cursos, f.curso),
    !turma && f.turno && TURNOS[f.turno],
    nome(o.tipos, f.tipo),
    f.prazo === "no" && "No prazo",
    f.prazo === "fora" && "Fora do prazo",
    f.busca?.trim() && `Busca ${f.busca}`,
  ], periodoNoNome(f.de, f.ate) ?? `emitido em ${periodoNoNome(hoje, hoje)}`);
}

/** Descreve os filtros em palavras, para o cabeçalho do documento. */
function filtrosEmTexto(f: Filtros, o: Opcoes) {
  const t: string[] = [];
  if (f.busca) t.push(`busca "${f.busca}"`);
  if (f.de || f.ate) t.push(`período ${f.de ? `de ${formatarData(f.de)}` : ""}${f.de && f.ate ? " " : ""}${f.ate ? `até ${formatarData(f.ate)}` : ""}`);
  if (nome(o.cursos, f.curso)) t.push(`curso ${nome(o.cursos, f.curso)}`);
  if (nome(o.turmas, f.turma)) t.push(`turma ${nome(o.turmas, f.turma)}`);
  if (f.turno && TURNOS[f.turno]) t.push(`turno ${TURNOS[f.turno].toLowerCase()}`);
  if (nome(o.empresas, f.empresa)) t.push(`empresa ${nome(o.empresas, f.empresa)}`);
  if (nome(o.tipos, f.tipo)) t.push(`tipo ${nome(o.tipos, f.tipo)}`);
  if (f.prazo === "no") t.push("só os enviados no prazo de 48 horas");
  if (f.prazo === "fora") t.push("só os enviados fora do prazo de 48 horas");
  return t;
}

function csv(nomeArquivo: string, linhas: LinhaEnvio[]) {
  const meses = [...new Set(linhas.flatMap((l) => Object.keys(diasPorMes(l.data_inicio, l.data_fim))))].sort();
  const out = [linhaCsv(["Protocolo", "Aprendiz", "Curso", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", ...meses.map((m) => `Dias em ${m.slice(5)}/${m.slice(0, 4)}`), "Enviado em", "No prazo 48h", "Situação", "Retirado em", "Retirado por"])];
  for (const l of linhas) {
    const pm = diasPorMes(l.data_inicio, l.data_fim);
    out.push(linhaCsv([
      l.protocolo, l.nome, l.curso ?? "", l.turma ?? "", TURNOS[l.turno ?? ""] ?? "", l.empresa ?? "",
      l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo, formatarData(l.data_inicio), formatarData(l.data_fim),
      String(diasEntre(l.data_inicio, l.data_fim)), ...meses.map((m) => String(pm[m] ?? "")),
      l.criado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), l.no_prazo ? "Sim" : "Não",
      l.retirado_em ? "Retirado" : STATUS[l.status]?.rotulo ?? l.status,
      l.retirado_em?.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) ?? "", l.retirado_por ?? "",
    ]));
  }
  return new Response("﻿" + out.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": anexo(`${nomeArquivo}.csv`),
      "Cache-Control": "no-store",
    },
  });
}

/**
 * A lista filtrada como documento, com os mesmos filtros e a ordem da tela.
 * ?formato=xlsx | docx | pdf (só a lista), pdf_completo | docx_completo | xlsx_completo (com os documentos) ou csv.
 */
export async function GET(req: Request) {
  try {
    return await gerar(req);
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}

async function gerar(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const p = Object.fromEntries(new URL(req.url).searchParams) as Filtros & { visao?: string; formato?: string };
  if (!dataValida(p.de)) delete p.de;
  if (!dataValida(p.ate)) delete p.ate;
  const visao = (p.visao && p.visao in VISOES ? p.visao : "retirada") as Visao;
  const [linhas, opcoes] = await Promise.all([listarEnvios(visao, p, 5000), opcoesFiltro()]);
  const nomeArquivo = nomeDaLista(visao, p, opcoes);
  const formato = p.formato ?? "csv";
  const completo = ehCompleto(formato);
  if (!(formato in TIPOS) && !completo) return csv(nomeArquivo, linhas);
  if (completo && linhas.length > MAX_COMPLETO) {
    return NextResponse.json({ erro: `São ${linhas.length} documentos. Com os documentos junto, o limite é ${MAX_COMPLETO} por vez: filtre por período, empresa ou turma e baixe de novo.` }, { status: 413 });
  }

  const r = montarRelatorio({
    lista: VISOES[visao].titulo,
    linhas,
    filtros: filtrosEmTexto(p, opcoes),
    ordem: rotuloOrdem(visao, p.ordem),
    geradoPor: u.nome,
    nomeArquivo,
    porEmpresa: porEmpresa(p.ordem),
  });
  if (completo) {
    const gerado = await gerarCompleto(formato, r, linhas);
    // Cada documento que sai num relatório fica registrado, como uma abertura
    const ids = linhas.flatMap((l) => l.arquivos.map((a) => a.id));
    if (ids.length) await query("insert into log_acesso (usuario_id, arquivo_id, acao) select $1, unnest($2::uuid[]), $3", [u.id, ids, `baixar_${formato}`]);
    return entregar(gerado);
  }
  const f = formato as keyof typeof TIPOS;
  const bytes = f === "xlsx" ? await relatorioXlsx(r) : f === "docx" ? await relatorioDocx(r) : await relatorioPdf(r);
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": TIPOS[f],
      "Content-Disposition": anexo(`${r.nomeArquivo}.${f}`),
      "Cache-Control": "no-store",
    },
  });
}
