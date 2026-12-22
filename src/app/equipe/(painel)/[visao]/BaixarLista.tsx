"use client";
import { useEffect, useId, useRef, useState } from "react";
import { baixarResposta, mensagemDeErro } from "./baixar";

const COMPLETOS = [
  { formato: "pdf_completo", rotulo: "PDF completo", ajuda: "Um arquivo só: a relação e cada documento em seguida" },
  { formato: "docx_completo", rotulo: "Word completo", ajuda: "Relação em Word, com a pasta dos documentos originais" },
  { formato: "xlsx_completo", rotulo: "Excel completo", ajuda: "Planilha em Excel, com a pasta dos documentos originais" },
];
const SIMPLES = [
  { formato: "xlsx", rotulo: "Excel" },
  { formato: "docx", rotulo: "Word" },
  { formato: "pdf", rotulo: "PDF" },
];

/** Baixa a lista inteira que está na tela (com os filtros). Mostra que está preparando e, se falhar, diz o motivo. */
export function BaixarLista({ consulta, total, destaque }: { consulta: string; total: number; destaque: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [preparando, setPreparando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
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

  async function baixar(formato: string, rotulo: string) {
    setAberto(false);
    setErro(null);
    setPreparando(rotulo);
    try {
      const q = new URLSearchParams(consulta);
      q.set("formato", formato);
      await baixarResposta(await fetch(`/api/equipe/planilha?${q}`), `Atestados.${formato.endsWith("completo") && formato !== "pdf_completo" ? "zip" : formato.split("_")[0]}`);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setPreparando(null);
    }
  }

  return (
    <div ref={caixa} className="relative flex flex-col gap-2 sm:items-end">
      <button ref={botao} type="button" aria-expanded={aberto} aria-controls={id} disabled={!!preparando || total === 0} onClick={() => setAberto((a) => !a)}
        className={`${destaque ? "botao-primario" : "botao-secundario"} min-h-11 px-4`}>
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" /></svg>
        {preparando ? `Preparando ${preparando}…` : "Baixar esta lista"}
      </button>
      {aberto && (
        <div id={id} className="absolute left-0 top-full z-20 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-linha bg-white p-3 text-left shadow-[0_18px_40px_-16px_rgba(0,50,98,.45)] sm:left-auto sm:right-0">
          <p className="px-2 pb-1 text-sm font-bold text-suave">Com os documentos</p>
          {COMPLETOS.map((c) => (
            <button key={c.formato} type="button" onClick={() => baixar(c.formato, c.rotulo)} className="block w-full rounded-lg px-2 py-2 text-left hover:bg-azul-claro">
              <span className="block font-bold text-marinho">{c.rotulo}</span>
              <span className="block text-sm text-suave">{c.ajuda}</span>
            </button>
          ))}
          <p className="mt-2 border-t border-linha px-2 pb-2 pt-3 text-sm font-bold text-suave">Só a lista, sem os documentos</p>
          <div className="grid grid-cols-3 gap-2 px-2 pb-1">
            {SIMPLES.map((s) => (
              <button key={s.formato} type="button" onClick={() => baixar(s.formato, s.rotulo)} aria-label={`Só a lista em ${s.rotulo}`} className="botao-secundario min-h-10 px-2 text-sm">{s.rotulo}</button>
            ))}
          </div>
        </div>
      )}
      <div aria-live="polite" className="max-w-md text-sm">
        {preparando && <p className="text-suave">Pode levar alguns segundos quando há muitos documentos.</p>}
        {erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{erro}</p>}
      </div>
    </div>
  );
}
