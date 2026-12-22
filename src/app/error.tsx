"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Logo } from "@/components/Logo";

/** Qualquer falha numa tela (ex.: o banco fora do ar por um instante) cai aqui, e não numa página em branco. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [tentando, iniciar] = useTransition();
  // reset() sozinho só redesenha a mesma falha; o refresh busca a tela de novo no servidor
  const deNovo = () => iniciar(() => { router.refresh(); reset(); });
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <Logo largura={130} />
      <h1 className="mt-10 text-3xl font-extrabold">Algo deu errado</h1>
      <p className="mt-3 text-suave">
        Não foi possível carregar esta tela agora. Espere alguns segundos e tente de novo. Se continuar, avise a secretaria.
      </p>
      <div className="mt-8 grid w-full gap-3">
        <button type="button" onClick={deNovo} disabled={tentando} className="botao-primario">{tentando ? "Tentando…" : "Tentar de novo"}</button>
        <Link href="/" className="botao-secundario">Voltar para o início</Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-suave">Código do erro: {error.digest}</p>}
    </main>
  );
}
