"use client";
import { useEffect, useId, useRef, useState } from "react";
import { baixarResposta, mensagemDeErro, prazoDoDownload } from "./baixar";

/** Pede o arquivo ao servidor, dizendo que está preparando e, se falhar, o motivo. */
export type Baixar = (url: string, rotulo: string, reserva: string) => void;

export function useBaixar() {
  const [preparando, setPreparando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  async function baixar(url: string, rotulo: string, reserva: string) {
    setErro(null);
    setPreparando(rotulo);
    try {
      await baixarResposta(await fetch(url, { signal: prazoDoDownload() }), reserva);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setPreparando(null);
    }
  }
  return { preparando, erro, baixar };
}

/** Botão que abre as opções de download. Fecha ao escolher, ao clicar fora e com Esc. */
export function MenuBaixar({ rotulo, destaque, desativado, espera, children }: {
  rotulo: string;
  destaque: boolean;
  desativado: boolean;
  /** O que dizer enquanto o arquivo é preparado. */
  espera: string;
  children: (baixar: Baixar) => React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const { preparando, erro, baixar } = useBaixar();
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAberto(false); botao.current?.focus(); } };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", tecla); };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative flex flex-col items-center gap-2 xl:items-end">
      <button ref={botao} type="button" aria-expanded={aberto} aria-controls={id} disabled={!!preparando || desativado} onClick={() => setAberto((a) => !a)}
        className={`${destaque ? "botao-primario" : "botao-secundario"} min-h-11 px-4`}>
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" /></svg>
        {preparando ? `Preparando ${preparando}…` : rotulo}
      </button>
      {aberto && (
        <div id={id} className="absolute left-1/2 top-full -translate-x-1/2 z-20 mt-2 whitespace-normal w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-linha bg-white p-3 text-left shadow-[0_18px_40px_-16px_rgba(0,50,98,.45)] xl:left-auto xl:right-0 xl:translate-x-0">
          {children((...pedido) => { setAberto(false); baixar(...pedido); })}
        </div>
      )}
      <div aria-live="polite" className="max-w-md whitespace-normal text-sm">
        {preparando && <p className="text-suave">{espera}</p>}
        {erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{erro}</p>}
      </div>
    </div>
  );
}

const FORMATOS = [
  { formato: "xlsx", rotulo: "Excel" },
  { formato: "docx", rotulo: "Word" },
  { formato: "pdf", rotulo: "PDF" },
];

/** Excel, Word e PDF lado a lado. O nome acessível diz também o que está sendo baixado. */
export function TresFormatos({ oQue, escolher }: { oQue: string; escolher: (formato: string, rotulo: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 px-2 pb-1">
      {FORMATOS.map((f) => (
        <button key={f.formato} type="button" onClick={() => escolher(f.formato, f.rotulo)} aria-label={`${oQue} em ${f.rotulo}`} className="botao-secundario min-h-10 px-2 text-sm">{f.rotulo}</button>
      ))}
    </div>
  );
}
