import { query } from "@/lib/db";
import { salvarTipo } from "../actions";
import { Aviso } from "../Aviso";

export default async function Tipos({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const f = await searchParams;
  const tipos = await query<{ id: string; nome: string; exige_descricao: boolean; ordem: number; ativo: boolean; uso: number }>(
    "select t.id, t.nome, t.exige_descricao, t.ordem, t.ativo, (select count(*)::int from envios e where e.tipo_id = t.id) as uso from tipos_documento t order by t.ativo desc, t.ordem, t.nome");
  const linha = (t?: (typeof tipos)[number]) => (
    <form action={salvarTipo} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input name="ordem" type="number" defaultValue={t?.ordem ?? tipos.length} aria-label="Ordem" className="campo min-h-9 w-16 px-2 text-sm" />
      <input name="nome" defaultValue={t?.nome} required placeholder={t ? undefined : "Novo tipo, ex.: Doação de sangue"} aria-label="Nome" className="campo min-h-9 flex-1 px-3 text-sm" />
      <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="exige_descricao" defaultChecked={t?.exige_descricao} className="size-4 accent-azul" /> Pede descrição</label>
      {t && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="ativo" defaultChecked={t.ativo} className="size-4 accent-azul" /> Ativo</label>}
      {t && <span className="w-20 text-right text-sm text-suave">{t.uso} envios</span>}
      <button className={t ? "botao-secundario min-h-9 px-3 text-sm" : "botao-primario min-h-9 px-3 text-sm"}>{t ? "Salvar" : "Adicionar"}</button>
    </form>
  );
  return (
    <section className="max-w-3xl">
      <Aviso ok={f.ok} erro={f.erro} />
      <p className="mb-3 text-sm text-suave">É a lista que o aprendiz vê no formulário, nesta ordem. Desative em vez de apagar: os envios antigos continuam com o tipo.</p>
      <div className="rounded-2xl border border-linha bg-white">{linha()}</div>
      <ul className="mt-4 divide-y divide-linha/70 rounded-2xl border border-linha bg-white">
        {tipos.map((t) => <li key={t.id}>{linha(t)}</li>)}
      </ul>
    </section>
  );
}
