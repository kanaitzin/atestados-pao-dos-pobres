"use client";
import { useState } from "react";

export function Imprimir() {
  return <button type="button" onClick={() => window.print()} className="botao-primario">Imprimir cartaz (A4)</button>;
}

export function CopiarMensagem({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button type="button" className="botao-secundario mt-3" onClick={async () => {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    }}>
      <span aria-live="polite">{copiado ? "Copiada!" : "Copiar mensagem"}</span>
    </button>
  );
}
