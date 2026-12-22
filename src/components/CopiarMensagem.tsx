"use client";
import { useState } from "react";

export function CopiarMensagem({ texto }: { texto: string }) {
  const [aviso, setAviso] = useState("");
  return (
    <button type="button" className="botao-secundario" onClick={async () => {
      try {
        await navigator.clipboard.writeText(texto);
        setAviso("Copiada!");
      } catch {
        setAviso("Não deu para copiar: selecione o texto"); // navegador sem permissão
      }
      setTimeout(() => setAviso(""), 2500);
    }}>
      <span aria-live="polite">{aviso || "Copiar mensagem"}</span>
    </button>
  );
}
