"use client";

export function Imprimir() {
  return <button type="button" onClick={() => window.print()} className="botao-primario">Imprimir cartaz (A4)</button>;
}
