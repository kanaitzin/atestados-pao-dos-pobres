"use client";

import Link from "next/link";
import { useErroDeTela } from "@/components/useErroDeTela";

/** Falha numa tela da equipe: o menu continua na lateral, e dá para seguir em outra tela. */
export default function ErroPainel({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { tentando, deNovo, titulo, texto, botao } = useErroDeTela(error, reset);
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center text-center">
      <h1 className="text-3xl font-extrabold">{titulo}</h1>
      <p className="mt-3 text-suave">{texto}</p>
      <div className="mt-8 grid w-full gap-3">
        <button type="button" onClick={deNovo} disabled={tentando} className="botao-primario">{botao}</button>
        <Link href="/equipe/triagem" className="botao-secundario">Ir para a Triagem</Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-suave">Código do erro: {error.digest}</p>}
    </main>
  );
}
