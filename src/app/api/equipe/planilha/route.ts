import { NextResponse } from "next/server";
import { VISOES, listarEnvios, type Filtros, type Visao } from "@/lib/consultas";
import { equipeAtual } from "@/lib/sessao";
import { STATUS, TURNOS, diasEntre, diasPorMes, formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { linhaCsv } from "./csv";

/** Planilha da lista filtrada, com os dias divididos por mês (para fechamento mensal). */
export async function GET(req: Request) {
  if (!(await equipeAtual())) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const p = Object.fromEntries(new URL(req.url).searchParams) as Filtros & { visao?: string };
  const visao = (p.visao && p.visao in VISOES ? p.visao : "retirada") as Visao;
  const linhas = await listarEnvios(visao, p, 5000);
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
      "Content-Disposition": `attachment; filename="atestados_${visao}_${hojeEmPortoAlegre()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
