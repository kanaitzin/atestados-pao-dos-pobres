import Link from "next/link";
import { query } from "@/lib/db";
import { formatarCpf, formatarData } from "@/lib/regras";
import { Aviso } from "../Aviso";

type P = { busca?: string; turma?: string; inativos?: string; ok?: string; erro?: string };

export default async function Aprendizes({ searchParams }: { searchParams: Promise<P> }) {
  const f = await searchParams;
  const params: unknown[] = [];
  const cond: string[] = [];
  if (!f.inativos) cond.push("a.ativo");
  if (f.busca?.trim()) {
    params.push(`%${f.busca.trim()}%`, f.busca.replace(/\D/g, "") || "-");
    cond.push(`(translate(lower(a.nome_completo), 'áàâãéêíóôõúç', 'aaaaeeiooouc') like translate(lower($${params.length - 1}), 'áàâãéêíóôõúç', 'aaaaeeiooouc') or a.cpf like $${params.length} || '%')`);
  }
  if (f.turma && /^[0-9a-f-]{36}$/.test(f.turma)) { params.push(f.turma); cond.push(`mat.turma_id = $${params.length}`); }
  const [lista, turmas] = await Promise.all([
    query<{ id: string; nome: string; cpf: string; data_nascimento: string; email: string | null; turma: string | null; empresa: string | null; ativo: boolean; envios: number }>(
      `select a.id, coalesce(a.nome_social, a.nome_completo) as nome, a.cpf, a.data_nascimento, a.email, t.nome as turma, e.nome as empresa, a.ativo,
              (select count(*)::int from envios en where en.aprendiz_id = a.id) as envios
         from aprendizes a
         left join lateral (select turma_id from matriculas m where m.aprendiz_id = a.id and (m.data_fim is null or m.data_fim >= current_date) order by data_inicio desc limit 1) mat on true
         left join turmas t on t.id = mat.turma_id
         left join lateral (select empresa_id from contratos c where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= current_date) order by data_inicio desc limit 1) con on true
         left join empresas e on e.id = con.empresa_id
        ${cond.length ? "where " + cond.join(" and ") : ""}
        order by t.nome nulls first, a.nome_completo limit 1000`, params),
    query<{ id: string; nome: string }>("select id, nome from turmas order by nome"),
  ]);

  return (
    <section>
      <Aviso ok={f.ok} erro={f.erro} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form method="get" className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="busca" className="mb-1 block text-sm font-bold text-marinho">Nome ou CPF</label>
            <input id="busca" name="busca" defaultValue={f.busca} className="campo min-h-10 w-64 px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="turma" className="mb-1 block text-sm font-bold text-marinho">Turma</label>
            <select id="turma" name="turma" defaultValue={f.turma ?? ""} className="campo min-h-10 px-3 text-sm">
              <option value="">Todas</option>
              {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" name="inativos" value="1" defaultChecked={!!f.inativos} className="size-4 accent-azul" /> Mostrar inativos
          </label>
          <button className="botao-primario min-h-10 text-sm">Filtrar</button>
        </form>
        <div className="flex gap-2">
          <Link href="/equipe/cadastros/importar" className="botao-secundario min-h-10 text-sm">Importar planilha</Link>
          <Link href="/equipe/cadastros/aprendizes/novo" className="botao-primario min-h-10 text-sm">Novo aprendiz</Link>
        </div>
      </div>

      <p className="mt-5 text-sm text-suave"><strong className="text-marinho">{lista.length}</strong> aprendiz(es)</p>
      {lista.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-linha bg-white px-6 py-10 text-center text-suave">
          Ninguém encontrado. Cadastre um aprendiz ou importe a planilha da turma.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-2xl border border-linha bg-white">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-linha text-marinho">
              <tr><th className="px-3 py-3">Nome</th><th className="px-3 py-3">CPF</th><th className="px-3 py-3">Nascimento</th><th className="px-3 py-3">Turma</th><th className="px-3 py-3">Empresa</th><th className="px-3 py-3 text-right">Envios</th></tr>
            </thead>
            <tbody className="divide-y divide-linha/70">
              {lista.map((a) => (
                <tr key={a.id} className={`hover:bg-azul-claro/30 ${a.ativo ? "" : "text-suave"}`}>
                  <td className="px-3 py-2.5">
                    <Link href={`/equipe/cadastros/aprendizes/${a.id}`} className="font-bold text-marinho hover:underline">{a.nome}</Link>
                    {!a.ativo && <span className="ml-2 rounded-full bg-linha px-2 text-xs font-bold">inativo</span>}
                    {!a.email && <span className="block text-xs text-aviso">sem e-mail: não recebe avisos</span>}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{formatarCpf(a.cpf)}</td>
                  <td className="px-3 py-2.5 tabular-nums">{formatarData(a.data_nascimento)}</td>
                  <td className="px-3 py-2.5">{a.turma ?? <span className="text-aviso">sem turma</span>}</td>
                  <td className="px-3 py-2.5">{a.empresa ?? <span className="text-suave">Sem empresa</span>}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{a.envios}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
