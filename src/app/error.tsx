"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";
import { useErroDeTela } from "@/components/useErroDeTela";

/** Qualquer falha numa tela (ex.: o banco fora do ar por um instante) cai aqui, e não numa página em branco. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { tentando, deNovo, titulo, texto, botao } = useErroDeTela(error, reset);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <Logo largura={130} />
      <h1 className="mt-10 text-3xl font-extrabold">{titulo}</h1>
      <p className="mt-3 text-suave">{texto} Se continuar, avise a secretaria.</p>
      <div className="mt-8 grid w-full gap-3">
        <button type="button" onClick={deNovo} disabled={tentando} className="botao-primario">{botao}</button>
        <Link href="/" className="botao-secundario">Voltar para o início</Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-suave">Código do erro: {error.digest}</p>}
    </main>
  );
}
