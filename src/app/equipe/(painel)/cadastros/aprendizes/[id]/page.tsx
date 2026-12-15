import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { formatarCpf } from "@/lib/regras";
import { historico as historicoAuditoria } from "@/lib/auditoria";
import { ListaAuditoria } from "@/components/ListaAuditoria";
import { FormAprendiz, type ValoresAprendiz } from "./FormAprendiz";

export default async function EditarAprendiz({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const novo = id === "novo";
  if (!novo && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [turmas, empresas, [atual]] = await Promise.all([
    query<{ id: string; nome: string; empresa_id: string | null }>("select id, nome, empresa_id from turmas where ativa order by nome"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo order by nome"),
    novo ? Promise.resolve([] as ValoresAprendiz[]) : query<ValoresAprendiz>(
      `select a.id, a.nome_completo, a.nome_social, a.cpf, a.data_nascimento, a.email, a.telefone, a.ativo,
              (select turma_id from matriculas m where m.aprendiz_id = a.id and (m.data_fim is null or m.data_fim >= current_date) order by data_inicio desc limit 1) as turma_id,
              (select empresa_id from contratos c where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= current_date) order by data_inicio desc limit 1) as empresa_id
         from aprendizes a where a.id = $1`, [id]),
  ]);
  if (!novo && !atual) notFound();
  const historico = novo ? [] : await query<{ turma: string; data_inicio: string; data_fim: string | null }>(
    "select t.nome as turma, m.data_inicio, m.data_fim from matriculas m join turmas t on t.id = m.turma_id where m.aprendiz_id = $1 order by m.data_inicio desc", [id]);
  const alteracoes = novo ? [] : await historicoAuditoria({ entidade: "aprendiz", entidadeId: id, limite: 50 });

  return (
    <section className="max-w-2xl">
      <Link href="/equipe/cadastros/aprendizes" className="text-sm text-suave underline underline-offset-2">Voltar para aprendizes</Link>
      <h2 className="mt-3 text-2xl font-bold">{novo ? "Novo aprendiz" : atual!.nome_completo}</h2>
      {!novo && <p className="text-suave">CPF {formatarCpf(atual!.cpf)}</p>}
      <FormAprendiz valores={atual ? { ...atual, cpf: formatarCpf(atual.cpf) } : null} turmas={turmas} empresas={empresas} />
      {historico.length > 1 && (
        <div className="mt-8">
          <h3 className="text-lg font-bold">Histórico de turmas</h3>
          <ul className="mt-2 text-sm">
            {historico.map((h, i) => <li key={i}>{h.turma}: desde {h.data_inicio.split("-").reverse().join("/")}{h.data_fim ? ` até ${h.data_fim.split("-").reverse().join("/")}` : " (atual)"}</li>)}
          </ul>
        </div>
      )}
      {!novo && (
        <details className="mt-8" open={alteracoes.length > 0 && alteracoes.length <= 3}>
          <summary className="cursor-pointer text-lg font-bold text-marinho">Alterações no cadastro ({alteracoes.length})</summary>
          <div className="mt-3"><ListaAuditoria linhas={alteracoes} mostrarEntidade={false} /></div>
        </details>
      )}
    </section>
  );
}
