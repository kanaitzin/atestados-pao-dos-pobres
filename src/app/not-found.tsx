import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-6 pb-10 pt-12 text-center sm:pt-16">
      <Capa className="h-80 sm:h-[22rem]" />
      <Aparencia curto="celular" noForte className="absolute right-4 top-[calc(var(--faixa,0px)+.875rem)] z-20" />
      <Link href="/" aria-label="Voltar para o início" className="na-cor-forte rounded-lg focus-visible:outline-lat"><Logo largura={140} /></Link>
      <div className="mt-8 w-full rounded-2xl border border-linha bg-superficie p-6 shadow-folha sm:p-8">
      <p className="text-sm font-bold uppercase tracking-widest text-azul">Erro 404</p>
      <h1 className="mt-2 text-3xl font-extrabold">Página não encontrada</h1>
      <p className="mt-3 text-suave">O endereço pode ter sido digitado errado ou a página não existe mais.</p>
      <div className="mt-8 grid w-full gap-3">
        <Link href="/entrar" className="botao-primario">Entrar como aluno</Link>
        <Link href="/equipe/entrar" className="botao-secundario">Entrar como colaborador</Link>
      </div>
      </div>
      <Link href="/" className="mt-6 text-sm text-suave underline underline-offset-2 hover:text-marinho">Voltar para o início</Link>
    </main>
  );
}
