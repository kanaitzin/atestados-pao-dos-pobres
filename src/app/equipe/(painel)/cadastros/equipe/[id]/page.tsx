import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/lib/db";
import { exigirAdmin } from "@/lib/sessao";
import { googleConfigurado } from "@/lib/google";
import { FormMembro, type ValoresMembro } from "./FormMembro";

export const metadata: Metadata = { title: "Cadastro da equipe" };

export default async function EditarMembro({ params }: { params: Promise<{ id: string }> }) {
  const eu = await exigirAdmin();
  const { id } = await params;
  const nova = id === "nova";
  if (!nova && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [atual] = nova ? [] : await query<ValoresMembro>(
    "select id, nome, email, papel, ativo, senha_hash is not null as tem_senha, assina_como from usuarios_equipe where id = $1", [id]);
  if (!nova && !atual) notFound();
  return (
    <section className="mx-auto max-w-xl">
      <Link href="/equipe/cadastros/equipe" className="text-sm text-suave underline underline-offset-2">Voltar para a equipe</Link>
      <h2 className="mt-3 text-2xl font-bold">{nova ? "Adicionar pessoa à equipe" : atual!.nome}</h2>
      <FormMembro valores={atual ?? null} google={googleConfigurado()} souEu={atual?.id === eu.id} />
    </section>
  );
}
