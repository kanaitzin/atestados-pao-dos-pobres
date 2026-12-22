import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { formatarCpf } from "@/lib/regras";
import { historico as historicoAuditoria } from "@/lib/auditoria";
import { ListaAuditoria } from "@/components/ListaAuditoria";
import { BaixarDeclaracao } from "@/components/BaixarDeclaracao";
import { FALTA, linhasDaDeclaracao } from "@/lib/declaracao";
import { declaracaoDe } from "@/lib/declaracao-servidor";
import { FormAprendiz, type ValoresAprendiz } from "./FormAprendiz";

export const metadata: Metadata = { title: "Cadastro de aprendiz" };

export default async function EditarAprendiz({ params }: { params: Promise<{ id: string }> }) {
  await exigirEquipe();
  const { id } = await params;
  const novo = id === "novo";
  if (!novo && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [turmas, empresas, [atual]] = await Promise.all([
    query<{ id: string; nome: string; empresa_id: string | null }>("select id, nome, empresa_id from turmas where ativa order by nome"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo order by nome"),
    novo ? Promise.resolve([] as ValoresAprendiz[]) : query<ValoresAprendiz>(
      `select a.id, a.nome_completo, a.nome_social, a.cpf, a.data_nascimento, a.email, a.telefone, a.ativo, v.turma_id, v.empresa_id
         from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where a.id = $1`, [id]),
  ]);
  if (!novo && !atual) notFound();
  const historico = novo ? [] : await query<{ turma: string; data_inicio: string; data_fim: string | null }>(
    "select t.nome as turma, m.data_inicio, m.data_fim from matriculas m join turmas t on t.id = m.turma_id where m.aprendiz_id = $1 order by m.data_inicio desc", [id]);
  const alteracoes = novo ? [] : await historicoAuditoria({ entidade: "aprendiz", entidadeId: id, limite: 50 });
  const declaracao = novo || !atual!.ativo ? null : await declaracaoDe(id);

  return (
    <section className="mx-auto max-w-2xl">
      <Link href="/equipe/cadastros/aprendizes" className="text-sm text-suave underline underline-offset-2">Voltar para aprendizes</Link>
      <h2 className="mt-3 text-2xl font-bold">{novo ? "Novo aprendiz" : atual!.nome_completo}</h2>
      {!novo && <p className="text-suave">CPF {formatarCpf(atual!.cpf)}</p>}
      <FormAprendiz valores={atual ? { ...atual, cpf: formatarCpf(atual.cpf) } : null} turmas={turmas} empresas={empresas} />
      {declaracao && (
        <div className="mt-8 cartao p-5">
          <h3 className="text-lg font-bold">Declaração de matrícula</h3>
          {"falta" in declaracao ? <p className="mt-1 text-aviso">{FALTA.equipe[declaracao.falta]}</p> : (
            <>
              <p className="mt-1 mb-4 text-suave">{linhasDaDeclaracao(declaracao.dados).map(([, t]) => t).slice(0, 4).join(" · ")}. O aprendiz também baixa pelo celular.</p>
              <BaixarDeclaracao href={`/api/declaracao?aprendiz=${id}`} className="botao-secundario" />
            </>
          )}
        </div>
      )}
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
