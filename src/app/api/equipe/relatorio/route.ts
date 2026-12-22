import { NextResponse } from "next/server";
import { listarDoMes } from "@/lib/consultas";
import { direto, entregar, falhaAoGerar } from "@/lib/documentos/entrega";
import { relatorioDaEmpresa, resumoDoMes, umArquivoPorEmpresa } from "@/lib/documentos/mensal";
import { ehSimples, gerarSimples } from "@/lib/documentos/pacote";
import { apurarMes, mesValido, pendentesDoMes } from "@/lib/relatorio-mensal";
import { equipeAtual } from "@/lib/sessao";

export const maxDuration = 120;

/**
 * Relatório mensal. ?mes=2026-11&formato=pdf | docx | xlsx e o que baixar:
 *  - tipo=empresa&empresa=<id | sem>: os aprendizes de uma empresa;
 *  - tipo=empresas: um ZIP com um arquivo por empresa;
 *  - tipo=resumo: só os totais de cada empresa, sem nomes.
 */
export async function GET(req: Request) {
  try {
    return await gerar(req);
  } catch (erro) {
    return falhaAoGerar(erro);
  }
}

const recusar = (erro: string, status: number) => NextResponse.json({ erro }, { status });

async function gerar(req: Request) {
  const u = await equipeAtual();
  if (!u) return recusar("Sessão expirada. Entre de novo.", 401);
  const p = new URL(req.url).searchParams;
  const mes = p.get("mes"), formato = p.get("formato"), tipo = p.get("tipo");
  if (!mesValido(mes) || !ehSimples(formato)) return recusar("Escolha o mês e o formato do relatório.", 400);
  const envios = await listarDoMes(mes);
  const empresas = apurarMes(envios, mes);
  if (tipo === "resumo") return direto(await gerarSimples(resumoDoMes(empresas, mes, u.nome, pendentesDoMes(envios)), formato));
  if (!empresas.length) return recusar("Nenhum documento aceito neste mês.", 404);
  if (tipo === "empresas") return entregar(await umArquivoPorEmpresa(empresas, mes, u.nome, formato));
  const empresa = empresas.find((e) => e.chave === p.get("empresa"));
  if (!empresa) return recusar("Esta empresa não tem documento aceito neste mês.", 404);
  return direto(await gerarSimples(relatorioDaEmpresa(empresa, mes, u.nome), formato));
}
