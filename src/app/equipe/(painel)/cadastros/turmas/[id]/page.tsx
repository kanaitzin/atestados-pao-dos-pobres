import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { FormTurma, type ValoresTurma } from "./FormTurma";

export const metadata: Metadata = { title: "Cadastro de turma" };

export default async function EditarTurma({ params }: { params: Promise<{ id: string }> }) {
  await exigirEquipe();
  const { id } = await params;
  const nova = id === "nova";
  if (!nova && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [cursos, empresas, [atual]] = await Promise.all([
    query<{ id: string; nome: string; sigla: string }>("select id, nome, sigla from cursos where ativo order by nome"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo order by nome"),
    nova ? Promise.resolve([] as ValoresTurma[]) : query<ValoresTurma>("select id, curso_id, empresa_id, turno, ciclo, nome, ativa, dias, hora_inicio, hora_fim from turmas where id = $1", [id]),
  ]);
  if (!nova && !atual) notFound();
  return (
    <section className="mx-auto max-w-2xl">
      <Link href="/equipe/cadastros/turmas" className="text-sm text-suave underline underline-offset-2">Voltar para turmas</Link>
      <h2 className="mt-3 text-2xl font-bold">{nova ? "Nova turma" : atual!.nome}</h2>
      <FormTurma valores={atual ?? null} cursos={cursos} empresas={empresas} ano={new Date().getFullYear()} />
    </section>
  );
}
