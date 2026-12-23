"use client";
import { useEffect, useId, useRef, useState } from "react";
import { CHAVE_TEMA, TEMAS, TEMA_PADRAO } from "@/lib/temas";

const doDocumento = () => document.documentElement.dataset.tema || TEMA_PADRAO;

function pintar(id: string) {
  document.documentElement.dataset.tema = id;
  // Barra do navegador no celular: a mesma cor do alto da tela
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--lat-fundo").match(/#[0-9a-f]{6}/i)?.[0] ?? "");
}

/** Botão e janela das cores da tela. Cada amostra leva o próprio data-tema: mostra as cores de verdade. */
export function Aparencia({ className = "", curto = false, noForte = false }: { /** Em cima da área de cor forte: contorno em vez de botão branco */ noForte?: boolean; className?: string; /** Só o ícone: sempre, ou só no celular */ curto?: boolean | "celular" }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false); // fechada, a janela nem existe na página: são 13 amostras
  const [atual, setAtual] = useState<string>(TEMA_PADRAO);
  const titulo = useId();

  useEffect(() => {
    pintar(doDocumento());
    // Trocou em outra aba: esta acompanha
    const outraAba = (e: StorageEvent) => { if (e.key === CHAVE_TEMA && TEMAS.some((t) => t.id === e.newValue)) { pintar(e.newValue!); setAtual(e.newValue!); } };
    window.addEventListener("storage", outraAba);
    return () => window.removeEventListener("storage", outraAba);
  }, []);

  useEffect(() => { if (aberta) janela.current?.showModal(); }, [aberta]);

  const abrir = () => { setAtual(doDocumento()); setAberta(true); };
  const escolher = (id: string) => {
    pintar(id);
    setAtual(id);
    try { localStorage.setItem(CHAVE_TEMA, id); } catch { /* navegador sem armazenamento: vale até recarregar */ }
  };

  return (
    <>
      <button type="button" onClick={abrir} aria-label="Aparência" title="Trocar as cores da tela"
        className={`inline-flex min-h-10 items-center gap-2 rounded-full border text-sm font-bold transition-colors print:hidden ${noForte ? "border-lat/40 bg-lat-passar text-lat hover:border-lat focus-visible:outline-lat" : "border-linha bg-superficie text-marinho hover:border-azul hover:bg-azul-claro"} ${curto === true ? "w-10 justify-center" : curto ? "min-h-11 w-11 justify-center sm:min-h-10 sm:w-auto sm:justify-start sm:pl-2.5 sm:pr-4" : "pl-2.5 pr-4"} ${className}`}>
        <svg aria-hidden viewBox="0 0 24 24" className={`size-5 shrink-0 ${noForte ? "" : "text-azul"}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4Z" />
          <g fill="currentColor" stroke="none"><circle cx="7.5" cy="11" r="1.4" /><circle cx="10" cy="7.3" r="1.4" /><circle cx="14.6" cy="7.3" r="1.4" /></g>
        </svg>
        {curto !== true && <span className={curto ? "hidden sm:inline" : ""}>Aparência</span>}
      </button>
      {aberta && <dialog ref={janela} aria-labelledby={titulo} onClose={() => setAberta(false)} onClick={(e) => { if (e.target === e.currentTarget) janela.current?.close(); }}
        className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(46rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl border border-linha bg-superficie p-0 text-left text-base font-normal text-tinta backdrop:bg-black/50">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-linha bg-superficie px-5 py-4">
          <div>
            <h2 id={titulo} className="text-xl font-extrabold">Aparência</h2>
            <p className="text-sm text-suave">Escolha as cores da tela. A escolha fica guardada neste aparelho.</p>
          </div>
          <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar" className="grid size-11 shrink-0 place-items-center rounded-full text-lg font-bold text-marinho hover:bg-azul-claro"><span aria-hidden>✕</span></button>
        </div>
        <div className="p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TEMAS.map((t, i) => (
              <button key={t.id} type="button" data-tema={t.id} aria-pressed={atual === t.id} onClick={() => escolher(t.id)}
                className={`${i ? "" : "col-span-full flex items-center gap-2 [&>span:first-child]:w-2/5 [&>span:last-child]:flex-1 sm:[&>span:first-child]:w-1/4"} rounded-2xl border-2 border-linha bg-superficie p-1.5 text-left text-sm font-bold text-tinta transition-transform hover:-translate-y-0.5 hover:border-azul aria-pressed:border-azul aria-pressed:ring-2 aria-pressed:ring-azul`}>
                <span aria-hidden className="relative flex h-20 gap-2 overflow-hidden rounded-xl border border-linha [background:var(--tela)]">
                  <span className="flex w-1/4 flex-col justify-center gap-1 px-1 [background:var(--lat-fundo)]">
                    <span className="mx-auto mb-1 h-1 w-3/5 rounded-full [background:var(--faixa-cor)]" /><span className="h-1.5 rounded-full bg-lat-ativo" /><span className="h-1 rounded-full bg-lat/60" /><span className="h-1 rounded-full bg-lat/60" />
                  </span>
                  <span className="flex flex-1 flex-col gap-1.5 py-2.5 pr-2">
                    <span className="h-4 rounded-md [background:var(--fita),var(--banner)]" />
                    <span className="flex flex-1 flex-col justify-end rounded-md bg-superficie p-1"><span className="ml-auto h-2.5 w-1/2 rounded-sm bg-principal" /></span>
                  </span>
                </span>
                <span className="flex min-h-10 items-center justify-between gap-1 px-1 leading-tight"><span>{t.nome}{!i && <span className="block font-normal text-suave">Cores da Fundação (padrão)</span>}</span>{atual === t.id && <span aria-hidden className="text-azul">✓</span>}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm text-suave">Verde de aceito, amarelo de atenção e vermelho de erro continuam com o mesmo sentido em todas as cores. Os relatórios e o cartaz saem sempre nas cores da Fundação.</p>
        </div>
      </dialog>}
    </>
  );
}
