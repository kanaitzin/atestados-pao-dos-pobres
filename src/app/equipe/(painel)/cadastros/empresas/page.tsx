import type { Metadata } from "next";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { HOJE_SQL } from "@/lib/regras";
import { salvarEmpresa } from "../actions";
import { ListaSimples } from "../ListaSimples";

export const metadata: Metadata = { title: "Empresas" };

export default async function Empresas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const f = await searchParams;
  const itens = await query<{ id: string; nome: string; ativo: boolean; uso: number }>(
    `select e.id, e.nome, e.ativo, (select count(*)::int from contratos c where c.empresa_id = e.id and (c.data_fim is null or c.data_fim >= ${HOJE_SQL})) as uso
       from empresas e order by e.ativo desc, e.nome`);
  return <ListaSimples itens={itens} acao={salvarEmpresa} rotuloNovo="Nova empresa parceira" ok={f.ok} erro={f.erro} />;
}
