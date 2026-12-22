"use client";
import { useState } from "react";
import { baixarResposta, mensagemDeErro, prazoDoDownload } from "@/app/equipe/(painel)/baixar";

export function BaixarDeclaracao({ href, className }: { href: string; className: string }) {
  const [estado, setEstado] = useState<{ gerando?: boolean; erro?: string; pronto?: boolean }>({});
  const baixar = async () => {
    setEstado({ gerando: true });
    try {
      await baixarResposta(await fetch(href, { signal: prazoDoDownload() }), "Declaração de matrícula.pdf");
      setEstado({ pronto: true });
    } catch (e) {
      setEstado({ erro: mensagemDeErro(e) });
    }
  };
  return (
    <>
      <button type="button" onClick={baixar} disabled={estado.gerando} className={className}>{estado.gerando ? "Preparando…" : "Baixar declaração (PDF)"}</button>
      <p role="status" className="text-sm text-suave [&:not(:empty)]:mt-2">{estado.pronto && "Pronto! O arquivo está nos downloads do seu aparelho."}</p>
      {estado.erro && <p role="alert" className="mt-2 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
    </>
  );
}
