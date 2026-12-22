import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/sessao";
import { historico } from "@/lib/auditoria";
import { ListaAuditoria } from "@/components/ListaAuditoria";

export const metadata: Metadata = { title: "Auditoria" };

const FILTROS = [
  ["", "Tudo"], ["aprendiz", "Aprendizes"], ["importacao", "Importações"], ["turma", "Turmas"], ["empresa", "Empresas"],
  ["curso", "Cursos"], ["tipo", "Tipos de documento"], ["equipe", "Equipe"], ["expurgo", "Expurgos"], ["download", "Downloads de listas"],
  ["declaracao", "Declarações assinadas e anuladas"], ["pedido", "Pedidos"],
] as const;

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ entidade?: string }> }) {
  await exigirAdmin();
  const { entidade = "" } = await searchParams;
  const valida = FILTROS.some(([v]) => v === entidade) ? entidade : "";
  const linhas = await historico({ entidade: valida || undefined, limite: 300 });
  return (
    <section>
      <p className="mx-auto max-w-2xl text-pretty text-center text-sm text-suave">
        Quem mudou o quê nos cadastros, com o valor de antes e o de depois, e quem baixou listas e relatórios. Serve para conferir correções e responder
        a pedidos de titulares (LGPD). As decisões sobre atestados ficam no histórico de cada envio.
      </p>
      <form className="mt-4 flex flex-wrap items-end justify-center gap-2">
        <div>
          <label htmlFor="entidade" className="rotulo">Mostrar</label>
          <select id="entidade" name="entidade" defaultValue={valida} className="campo min-w-56">
            {FILTROS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </div>
        <button className="botao-secundario">Filtrar</button>
      </form>
      <div className="mt-4"><ListaAuditoria linhas={linhas} /></div>
      {linhas.length === 300 && <p className="mt-3 text-sm text-suave">Mostrando os 300 registros mais recentes.</p>}
    </section>
  );
}
