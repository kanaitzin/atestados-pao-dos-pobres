"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { siteAtualizado } from "./falhas";

const CHAVE = "recarregou-em";

/** O que as telas de erro têm em comum: o texto certo para cada causa e o botão "Tentar de novo". */
export function useErroDeTela(error: Error & { digest?: string }, reset: () => void) {
  const router = useRouter();
  const [tentando, iniciar] = useTransition();
  const [semRede, setSemRede] = useState(false);
  const antiga = siteAtualizado(error);
  // reset() sozinho só redesenha a mesma falha; o refresh busca a tela de novo no servidor
  const deNovo = () => (antiga ? location.reload() : iniciar(() => { router.refresh(); reset(); }));

  useEffect(() => {
    console.error(error);
    // Site atualizado com a aba aberta: recarregar resolve. Uma vez por minuto, para nunca ficar em círculo.
    if (!antiga || !navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(CHAVE) ?? 0) < 60_000) return;
      sessionStorage.setItem(CHAVE, String(Date.now()));
    } catch { return; }
    location.reload();
  }, [error, antiga]);

  useEffect(() => {
    const ver = () => setSemRede(!navigator.onLine);
    ver();
    window.addEventListener("online", ver);
    window.addEventListener("offline", ver);
    return () => { window.removeEventListener("online", ver); window.removeEventListener("offline", ver); };
  }, []);

  return {
    tentando,
    deNovo,
    titulo: semRede ? "Sem internet" : "Algo deu errado",
    texto: semRede ? "Confira a conexão. Quando ela voltar, clique em Tentar de novo."
      : antiga ? "O sistema foi atualizado. Recarregue a página para continuar."
      : "Não foi possível carregar esta tela agora. Espere alguns segundos e tente de novo.",
    botao: tentando ? "Tentando…" : antiga ? "Recarregar a página" : "Tentar de novo",
  };
}
