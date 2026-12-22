import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Logo } from "@/components/Logo";

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <Aparencia curto="celular" className="absolute right-4 top-[calc(var(--faixa,0px)+.875rem)] z-20" />
      <Link href="/" aria-label="Voltar para o início"><Logo largura={130} /></Link>
      <p className="mt-10 text-sm font-bold uppercase tracking-widest text-azul">Erro 404</p>
      <h1 className="mt-2 text-3xl font-extrabold">Página não encontrada</h1>
      <p className="mt-3 text-suave">O endereço pode ter sido digitado errado ou a página não existe mais.</p>
      <div className="mt-8 grid w-full gap-3">
        <Link href="/entrar" className="botao-primario">Entrar como aluno</Link>
        <Link href="/equipe/entrar" className="botao-secundario">Entrar como colaborador</Link>
      </div>
      <Link href="/" className="mt-4 text-sm text-suave underline underline-offset-2 hover:text-marinho">Voltar para o início</Link>
    </main>
  );
}
