import type { Metadata } from "next";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { salvarCurso } from "../actions";
import { ListaSimples } from "../ListaSimples";

export const metadata: Metadata = { title: "Cursos" };

export default async function Cursos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const f = await searchParams;
  const itens = await query<{ id: string; nome: string; sigla: string; ativo: boolean; uso: number }>(
    "select c.id, c.nome, c.sigla, c.ativo, (select count(*)::int from turmas t where t.curso_id = c.id and t.ativa) as uso from cursos c order by c.ativo desc, c.nome");
  return <ListaSimples itens={itens} acao={salvarCurso} comSigla rotuloNovo="Novo curso" ok={f.ok} erro={f.erro} />;
}
