"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

/** Falha numa tela da equipe: o menu continua na lateral, e dá para seguir em outra tela. */
export default function ErroPainel({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [tentando, iniciar] = useTransition();
  // reset() sozinho só redesenha a mesma falha; o refresh busca a tela de novo no servidor
  const deNovo = () => iniciar(() => { router.refresh(); reset(); });
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center text-center">
      <h1 className="text-3xl font-extrabold">Algo deu errado</h1>
      <p className="mt-3 text-suave">
        Não foi possível carregar esta tela agora. Espere alguns segundos e tente de novo.
      </p>
      <div className="mt-8 grid w-full gap-3">
        <button type="button" onClick={deNovo} disabled={tentando} className="botao-primario">{tentando ? "Tentando…" : "Tentar de novo"}</button>
        <Link href="/equipe/triagem" className="botao-secundario">Ir para a Triagem</Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-suave">Código do erro: {error.digest}</p>}
    </main>
  );
}
