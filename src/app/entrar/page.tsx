import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";
import { DEMO, mostrarDemo } from "@/lib/demo";
import { formatarData } from "@/lib/regras";
import { aprendizAtual } from "@/lib/sessao";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar como aluno" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ corrigir?: string | string[] }> }) {
  const { corrigir: pedido } = await searchParams;
  const corrigir = typeof pedido === "string" && /^[0-9a-f-]{36}$/.test(pedido) ? pedido : undefined;
  // Clicou no e-mail e ainda está com a sessão aberta: não precisa entrar de novo
  if (corrigir && (await aprendizAtual())) redirect(`/aprendiz/enviar?corrigir=${corrigir}`);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-12 sm:pt-16">
      <Capa className="h-80 sm:h-[22rem]" />
      <Aparencia curto="celular" noForte className="absolute right-4 top-3.5 z-20" />
      <Link href="/" aria-label="Voltar para o início" className="na-cor-forte mx-auto rounded-lg focus-visible:outline-lat"><Logo largura={140} /></Link>
      <div className="mt-8 rounded-2xl border border-linha bg-superficie p-6 sm:p-8 shadow-folha">
        <p className="text-center text-sm font-bold uppercase tracking-widest text-azul">Entrar como aluno</p>
        <h1 className="mt-2 text-center text-3xl font-extrabold">Quem está enviando?</h1>
        <p className="mt-2 text-center text-suave">{corrigir ? "Entre para ver o que corrigir e mandar o documento de novo." : "Use os mesmos dados do seu cadastro no programa."}</p>
        <FormEntrar corrigir={corrigir} />
      </div>
      <p className="mt-6 text-center text-sm text-suave">
        É da equipe? <Link href="/equipe/entrar" className="font-bold text-azul underline underline-offset-2 hover:text-marinho">Entrar como colaborador</Link>
      </p>
      <Link href="/" className="mt-2 text-center text-sm text-suave underline underline-offset-2 hover:text-marinho">Voltar para o início</Link>
      <Link href="/privacidade" className="mt-2 text-center text-sm text-suave underline underline-offset-2 hover:text-marinho">Como cuidamos dos seus dados</Link>
      {mostrarDemo() && (
        <aside className="mt-6 rounded-xl border border-dashed border-azul/50 bg-azul-claro/60 px-4 py-3 text-sm">
          <p className="font-bold text-marinho">Acesso de demonstração</p>
          <p>CPF {DEMO.aprendiz.cpf} · nascimento {formatarData(DEMO.aprendiz.nascimento)}</p>
        </aside>
      )}
    </main>
  );
}
