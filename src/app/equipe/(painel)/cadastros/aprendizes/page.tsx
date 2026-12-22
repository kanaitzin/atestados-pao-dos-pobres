import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db";
import { cpfNaBusca, limparFiltros, semAcento, termoDeBusca } from "@/lib/consultas";
import { exigirEquipe } from "@/lib/sessao";
import { formatarCpf, formatarData, plural } from "@/lib/regras";
import { Aviso } from "../Aviso";

export const metadata: Metadata = { title: "Aprendizes" };

const LIMITE = 1000;
const SO_COMPUTADOR = "hidden px-3 py-2.5 md:table-cell";

type P = { busca?: string; turma?: string; inativos?: string; ok?: string; erro?: string };

export default async function Aprendizes({ searchParams }: { searchParams: Promise<P> }) {
  await exigirEquipe();
  const f: P = limparFiltros(await searchParams);
  const params: unknown[] = [];
  const cond: string[] = [];
  if (!f.inativos) cond.push("a.ativo");
  if (f.busca?.trim()) {
    params.push(termoDeBusca(f.busca));
    const nome = `${semAcento("concat_ws(' ', a.nome_social, a.nome_completo)")} like ${semAcento(`$${params.length}`)}`;
    const cpf = cpfNaBusca(f.busca);
    if (cpf) params.push(`${cpf}%`);
    cond.push(cpf ? `(${nome} or a.cpf like $${params.length})` : nome);
  }
  if (f.turma && /^[0-9a-f-]{36}$/.test(f.turma)) { params.push(f.turma); cond.push(`v.turma_id = $${params.length}`); }
  const [lista, turmas] = await Promise.all([
    query<{ id: string; nome: string; cpf: string; data_nascimento: string; email: string | null; turma: string | null; empresa: string | null; ativo: boolean; envios: number }>(
      `select a.id, coalesce(a.nome_social, a.nome_completo) as nome, a.cpf, a.data_nascimento, a.email, t.nome as turma, e.nome as empresa, a.ativo,
              (select count(*)::int from envios en where en.aprendiz_id = a.id) as envios
         from aprendizes a
         join vinculos_atuais v on v.aprendiz_id = a.id
         left join turmas t on t.id = v.turma_id
         left join empresas e on e.id = v.empresa_id
        ${cond.length ? "where " + cond.join(" and ") : ""}
        order by t.nome nulls first, a.nome_completo limit ${LIMITE}`, params),
    query<{ id: string; nome: string }>("select id, nome from turmas order by nome"),
  ]);

  return (
    <section>
      <Aviso ok={f.ok} erro={f.erro} />
      <div className="cartao flex flex-wrap items-end justify-center gap-3 p-4 lg:justify-between">
        <form method="get" className="flex w-full flex-wrap items-end justify-center gap-2 md:w-auto">
          <div className="w-full sm:w-auto">
            <label htmlFor="busca" className="mb-1 block text-sm font-bold text-marinho">Nome ou CPF</label>
            <input id="busca" name="busca" defaultValue={f.busca} className="campo min-h-10 px-3 text-sm sm:w-56" />
          </div>
          <div>
            <label htmlFor="turma" className="mb-1 block text-sm font-bold text-marinho">Turma</label>
            <select id="turma" name="turma" defaultValue={f.turma ?? ""} className="campo min-h-10 px-3 text-sm sm:w-56">
              <option value="">Todas</option>
              {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" name="inativos" value="1" defaultChecked={!!f.inativos} className="size-5 accent-azul" /> Mostrar inativos
          </label>
          <button className="botao-primario min-h-10 text-sm">Filtrar</button>
        </form>
        <div className="flex gap-2">
          <Link href="/equipe/cadastros/importar" className="botao-secundario min-h-10 text-sm">Importar planilha</Link>
          <Link href="/equipe/cadastros/aprendizes/novo" className="botao-primario min-h-10 text-sm">Novo aprendiz</Link>
        </div>
      </div>

      <p className="mt-5 text-sm text-suave"><strong className="text-marinho">{lista.length.toLocaleString("pt-BR")}</strong> {lista.length === 1 ? "aprendiz" : "aprendizes"}{lista.length === LIMITE && ". Mostrando só os primeiros: use a busca para achar os outros."}</p>
      {lista.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-linha bg-superficie px-6 py-10 text-center text-suave">
          Ninguém encontrado. Cadastre um aprendiz ou importe a planilha da turma.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto cartao">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-linha bg-azul-claro text-marinho">
              <tr><th className="px-3 py-3">Nome</th><th className={SO_COMPUTADOR}>CPF</th><th className={SO_COMPUTADOR}>Nascimento</th><th className={SO_COMPUTADOR}>Turma</th><th className={SO_COMPUTADOR}>Empresa</th><th className={`${SO_COMPUTADOR} text-center`}>Envios</th></tr>
            </thead>
            <tbody className="divide-y divide-linha/70">
              {lista.map((a) => (
                <tr key={a.id} className={`hover:bg-azul-claro/30 ${a.ativo ? "" : "text-suave"}`}>
                  <td className="px-3 py-2.5">
                    <Link href={`/equipe/cadastros/aprendizes/${a.id}`} className="text-base font-bold text-marinho hover:underline md:text-sm">{a.nome}</Link>
                    {!a.ativo && <span className="ml-2 rounded-full bg-linha px-2 text-xs font-bold">inativo</span>}
                    {!a.email && <span className="block text-xs text-aviso">sem e-mail: não recebe avisos</span>}
                    <div className="mt-1 space-y-0.5 md:hidden">
                      <p className="tabular-nums">CPF {formatarCpf(a.cpf)} · {formatarData(a.data_nascimento)}</p>
                      <p className="text-suave">{a.turma ?? "Sem turma"} · {a.empresa ?? "Sem empresa"}</p>
                      <p className="text-suave">{plural(a.envios, "envio", "envios")}</p>
                    </div>
                  </td>
                  <td className={`${SO_COMPUTADOR} whitespace-nowrap tabular-nums`}>{formatarCpf(a.cpf)}</td>
                  <td className={`${SO_COMPUTADOR} whitespace-nowrap tabular-nums`}>{formatarData(a.data_nascimento)}</td>
                  <td className={SO_COMPUTADOR}>{a.turma ?? <span className="text-aviso">sem turma</span>}</td>
                  <td className={SO_COMPUTADOR}>{a.empresa ?? <span className="text-suave">Sem empresa</span>}</td>
                  <td className={`${SO_COMPUTADOR} text-center tabular-nums`}>{a.envios}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
