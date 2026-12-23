import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { Aviso } from "../../Aviso";
import { GrupoAprendizes, type AprendizDaTurma } from "./GrupoAprendizes";
import { FormTurma, type ValoresTurma } from "./FormTurma";

export const metadata: Metadata = { title: "Cadastro de turma" };

export default async function EditarTurma({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await exigirEquipe();
  const { id } = await params;
  const f = await searchParams;
  const nova = id === "nova";
  if (!nova && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [cursos, empresas, [atual], aprendizes, turmas] = await Promise.all([
    query<{ id: string; nome: string; sigla: string }>("select id, nome, sigla from cursos where ativo order by nome"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo order by nome"),
    nova ? Promise.resolve([] as ValoresTurma[]) : query<ValoresTurma>("select id, curso_id, empresa_id, turno, ciclo, nome, ativa, dias, hora_inicio, hora_fim from turmas where id = $1", [id]),
    nova ? Promise.resolve([] as AprendizDaTurma[]) : query<AprendizDaTurma>(
      `select a.id, coalesce(a.nome_social, a.nome_completo) as nome, a.ativo,
              (select count(*)::int from envios e where e.aprendiz_id = a.id and e.status in ('enviado', 'correcao')) as esperando
         from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where v.turma_id = $1 order by lower(coalesce(a.nome_social, a.nome_completo))`, [id]),
    nova ? Promise.resolve([] as { id: string; nome: string }[]) : query<{ id: string; nome: string }>("select id, nome from turmas where ativa and id <> $1 order by nome", [id]),
  ]);
  const ativos = aprendizes.filter((a) => a.ativo);
  const inativos = aprendizes.filter((a) => !a.ativo);
  const chave = (l: AprendizDaTurma[]) => l.map((a) => a.id).join(); // a lista mudou: começa com nada marcado
  if (!nova && !atual) notFound();
  return (
    <section className="mx-auto max-w-2xl">
      <Link href="/equipe/cadastros/turmas" className="text-sm text-suave underline underline-offset-2">Voltar para turmas</Link>
      <Aviso ok={f.ok} erro={f.erro} />
      <h2 className="mt-3 text-2xl font-bold">{nova ? "Nova turma" : atual!.nome}</h2>
      <FormTurma valores={atual ?? null} cursos={cursos} empresas={empresas} ano={new Date().getFullYear()} />
      {!nova && (
        <section aria-labelledby="titulo-aprendizes" className="mt-6 cartao p-5">
          <h3 id="titulo-aprendizes" className="text-xl font-bold">Aprendizes desta turma</h3>
          {ativos.length > 0
            ? <GrupoAprendizes key={chave(ativos)} turma={id} aprendizes={ativos} turmas={turmas} />
            : <p className="mt-2 text-suave">Nenhum aprendiz ativo nesta turma.</p>}
          {inativos.length > 0 && (
            <details className="mt-6 border-t border-linha pt-4">
              <summary className="cursor-pointer font-bold text-marinho">Inativos ({inativos.length})</summary>
              <GrupoAprendizes key={chave(inativos)} turma={id} aprendizes={inativos} />
            </details>
          )}
        </section>
      )}
    </section>
  );
}
