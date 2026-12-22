import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { HOJE_SQL, TURNOS } from "@/lib/regras";
import { diasPorExtenso, horarioPorExtenso } from "@/lib/declaracao";
import { Aviso } from "../Aviso";

export const metadata: Metadata = { title: "Turmas" };

export default async function Turmas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const f = await searchParams;
  const turmas = await query<{ id: string; nome: string; curso: string; empresa: string | null; turno: string; ciclo: string; ativa: boolean; dias: string | null; hora_inicio: string | null; hora_fim: string | null; aprendizes: number }>(
    `select t.id, t.nome, c.nome as curso, e.nome as empresa, t.turno, t.ciclo, t.ativa, t.dias, t.hora_inicio, t.hora_fim,
            (select count(*)::int from matriculas m join aprendizes a on a.id = m.aprendiz_id
              where m.turma_id = t.id and a.ativo and (m.data_fim is null or m.data_fim >= ${HOJE_SQL})) as aprendizes
       from turmas t join cursos c on c.id = t.curso_id left join empresas e on e.id = t.empresa_id
      order by t.ativa desc, t.nome`);
  return (
    <section>
      <Aviso ok={f.ok} erro={f.erro} />
      <div className="flex justify-end"><Link href="/equipe/cadastros/turmas/nova" className="botao-primario min-h-10 text-sm">Nova turma</Link></div>
      <div className="mt-3 overflow-x-auto cartao">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="border-b border-linha bg-azul-claro text-marinho">
            <tr><th className="px-3 py-3">Turma</th><th className="px-3 py-3">Curso</th><th className="px-3 py-3">Empresa</th><th className="px-3 py-3">Turno</th><th className="px-3 py-3">Dias e horário</th><th className="px-3 py-3">Ciclo</th><th className="px-3 py-3 text-center">Aprendizes</th></tr>
          </thead>
          <tbody className="divide-y divide-linha/70">
            {turmas.map((t) => (
              <tr key={t.id} className={t.ativa ? "" : "text-suave"}>
                <td className="px-3 py-2.5">
                  <Link href={`/equipe/cadastros/turmas/${t.id}`} className="font-bold text-marinho hover:underline">{t.nome}</Link>
                  {!t.ativa && <span className="ml-2 rounded-full bg-linha px-2 text-xs font-bold">encerrada</span>}
                </td>
                <td className="px-3 py-2.5">{t.curso}</td>
                <td className="px-3 py-2.5">{t.empresa ?? "Várias"}</td>
                <td className="px-3 py-2.5">{TURNOS[t.turno]}</td>
                <td className="px-3 py-2.5">
                  {t.dias && t.hora_inicio && t.hora_fim
                    ? <>{diasPorExtenso(t.dias)}<br /><span className="text-suave">{horarioPorExtenso(t.hora_inicio, t.hora_fim)}</span></>
                    : t.ativa ? <span className="whitespace-nowrap rounded-full bg-aviso-fundo px-2.5 py-0.5 font-bold text-aviso">Falta preencher</span> : "Não informado"}
                </td>
                <td className="px-3 py-2.5">{t.ciclo}</td>
                <td className="px-3 py-2.5 text-center tabular-nums">
                  <Link href={`/equipe/cadastros/aprendizes?turma=${t.id}`} className="hover:underline">{t.aprendizes}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
