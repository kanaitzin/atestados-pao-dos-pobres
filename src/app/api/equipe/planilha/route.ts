import { NextResponse } from "next/server";
import { VISOES, limparFiltros, listarEnvios, opcoesFiltro, porEmpresa, rotuloOrdem, type Filtros, type LinhaEnvio, type Visao } from "@/lib/consultas";
import { query } from "@/lib/db";
import { registrar } from "@/lib/auditoria";
import { equipeAtual } from "@/lib/sessao";
import { anexo, montarNome, periodoNoNome } from "@/lib/nome-arquivo";
import { ENVIADO_A_EMPRESA, STATUS, TURNOS, dataValida, diasEntre, diasPorMes, formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { montarRelatorio } from "@/lib/documentos/relatorio";
import { linhaCsv } from "./csv";
import { ehCompleto, ehSimples, gerarCompleto, gerarSimples } from "@/lib/documentos/pacote";
import { direto, entregar, falhaAoGerar } from "@/lib/documentos/entrega";

// Relatórios com os documentos levam alguns segundos a mais
export const maxDuration = 120;
/** Acima disso, o relatório com os documentos fica pesado demais para um e-mail: melhor filtrar. */
export const MAX_COMPLETO = 300;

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
  if (f.de || f.ate) t.push(f.de && f.ate ? `período de ${formatarData(f.de)} a ${formatarData(f.ate)}` : f.de ? `a partir de ${formatarData(f.de)}` : `até ${formatarData(f.ate!)}`);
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
  const out = [linhaCsv(["Protocolo", "Aprendiz", "Curso", "Turma", "Turno", "Empresa", "Documento", "Início", "Fim", "Dias", ...meses.map((m) => `Dias em ${m.slice(5)}/${m.slice(0, 4)}`), "Recebido em", "No prazo 48h", "Situação", "Enviado à empresa em", "Enviado à empresa por"])];
  for (const l of linhas) {
    const pm = diasPorMes(l.data_inicio, l.data_fim);
    out.push(linhaCsv([
      l.protocolo, l.nome, l.curso ?? "", l.turma ?? "", TURNOS[l.turno ?? ""] ?? "", l.empresa ?? "",
      l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo, formatarData(l.data_inicio), formatarData(l.data_fim),
      String(diasEntre(l.data_inicio, l.data_fim)), ...meses.map((m) => String(pm[m] ?? "")),
      l.criado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), l.no_prazo ? "Sim" : "Não",
      l.retirado_em ? ENVIADO_A_EMPRESA : STATUS[l.status]?.rotulo ?? l.status,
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
  if (!u) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });
  const p = limparFiltros<Filtros & { visao?: string; formato?: string }>(Object.fromEntries(new URL(req.url).searchParams));
  if (!dataValida(p.de)) delete p.de;
  if (!dataValida(p.ate)) delete p.ate;
  const visao = (p.visao && p.visao in VISOES ? p.visao : "retirada") as Visao;
  const [linhas, opcoes] = await Promise.all([listarEnvios(visao, p, 5000), opcoesFiltro()]);
  const nomeArquivo = nomeDaLista(visao, p, opcoes);
  const formato = p.formato ?? "csv";
  const completo = ehCompleto(formato);
  // A lista sem os documentos também tem nomes de aprendizes: fica na auditoria quem baixou. (Com os documentos, o registro é por arquivo.)
  if (!completo) {
    const empresa = nome(opcoes.empresas, p.empresa);
    await registrar({ usuarioId: u.id, entidade: "download", acao: "baixar", depois: { lista: VISOES[visao].titulo, ...(empresa && { empresa }), documentos: linhas.length, formato: ehSimples(formato) ? formato : "csv" } });
  }
  if (!completo && !ehSimples(formato)) return csv(nomeArquivo, linhas);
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
  if (ehCompleto(formato)) {
    const gerado = await gerarCompleto(formato, r, linhas);
    // Cada documento que sai num relatório fica registrado, como uma abertura
    const ids = linhas.flatMap((l) => l.arquivos.map((a) => a.id));
    if (ids.length) await query("insert into log_acesso (usuario_id, arquivo_id, acao) select $1, unnest($2::uuid[]), $3", [u.id, ids, `baixar_${formato}`]);
    return entregar(gerado);
  }
  return direto(await gerarSimples(r, formato));
}
