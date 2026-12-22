import type { Metadata } from "next";
import { query } from "@/lib/db";
import { plural } from "@/lib/regras";
import { exigirEquipe } from "@/lib/sessao";
import { FormAcao } from "@/components/FormAcao";
import { salvarTipo } from "../actions";
import { Aviso } from "../Aviso";

export const metadata: Metadata = { title: "Tipos de documento" };

export default async function Tipos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const f = await searchParams;
  const tipos = await query<{ id: string; nome: string; exige_descricao: boolean; ordem: number; ativo: boolean; uso: number }>(
    "select t.id, t.nome, t.exige_descricao, t.ordem, t.ativo, (select count(*)::int from envios e where e.tipo_id = t.id) as uso from tipos_documento t order by t.ativo desc, t.ordem, t.nome");
  const linha = (t?: (typeof tipos)[number]) => (
    <FormAcao acao={salvarTipo} novo={!t} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input name="ordem" type="number" defaultValue={t?.ordem ?? tipos.length} aria-label="Ordem" className="campo min-h-10 w-16 px-2 text-sm" />
      <input name="nome" defaultValue={t?.nome} required placeholder={t ? undefined : "Novo tipo, ex.: Doação de sangue"} aria-label="Nome" className="campo min-h-10 min-w-0 flex-1 basis-[calc(100%-5rem)] px-3 text-sm sm:basis-0" />
      <label className="flex min-h-10 items-center gap-2 px-1 text-sm"><input type="checkbox" name="exige_descricao" defaultChecked={t?.exige_descricao} className="size-5 accent-azul" /> Pede descrição</label>
      {t && <label className="flex min-h-10 items-center gap-2 px-1 text-sm"><input type="checkbox" name="ativo" defaultChecked={t.ativo} className="size-5 accent-azul" /> Ativo</label>}
      {t && <span className="order-last basis-full px-1 text-sm text-suave sm:order-none sm:w-20 sm:basis-auto sm:text-right">{plural(t.uso, "envio", "envios")}</span>}
      <button className={t ? "botao-secundario min-h-10 px-3 text-sm" : "botao-primario min-h-10 px-3 text-sm"}>{t ? "Salvar" : "Adicionar"}</button>
    </FormAcao>
  );
  return (
    <section className="mx-auto max-w-3xl">
      <Aviso ok={f.ok} erro={f.erro} />
      <p className="mb-3 text-sm text-suave">É a lista que o aprendiz vê no formulário, nesta ordem. Desative em vez de apagar: os envios antigos continuam com o tipo.</p>
      <div className="cartao">{linha()}</div>
      <ul className="mt-4 divide-y divide-linha/70 cartao">
        {tipos.map((t) => <li key={t.id}>{linha(t)}</li>)}
      </ul>
    </section>
  );
}
