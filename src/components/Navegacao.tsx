"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const DEMORA_MS = 8_000;
const DESISTE_MS = 45_000;

/**
 * Para a tela nunca parecer travada:
 *  - ao clicar num link, mostra "Carregando…" até a tela nova chegar, e avisa se estiver demorando;
 *  - sem internet, avisa e segura o clique (sem isto, o navegador trocaria a página pela tela de erro dele,
 *    e o que estava preenchido se perderia).
 */
export function Navegacao() {
  const caminho = usePathname();
  const busca = useSearchParams();
  const [indo, setIndo] = useState<{ para: string; demora: boolean } | null>(null);
  const [semRede, setSemRede] = useState<"" | "caiu" | "tentou">("");

  useEffect(() => { setIndo(null); }, [caminho, busca]);

  useEffect(() => {
    const clique = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a?.href || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
      const destino = new URL(a.href);
      if (destino.origin !== location.origin || destino.pathname.startsWith("/api/")) return;
      if (destino.pathname === location.pathname && destino.search === location.search) return;
      if (!navigator.onLine) {
        e.preventDefault();
        e.stopPropagation();
        setSemRede("tentou");
        return;
      }
      setIndo({ para: destino.href, demora: false });
    };
    // Formulários de busca comuns (método get) recarregam a página inteira
    const envio = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (!e.defaultPrevented && f.method === "get") setIndo({ para: "", demora: false });
    };
    const caiu = () => { setSemRede("caiu"); setIndo(null); };
    const voltou = () => setSemRede("");
    const restaurada = () => setIndo(null); // botão Voltar do navegador
    if (!navigator.onLine) caiu();
    document.addEventListener("click", clique, true);
    window.addEventListener("submit", envio);
    window.addEventListener("offline", caiu);
    window.addEventListener("online", voltou);
    window.addEventListener("pageshow", restaurada);
    return () => {
      document.removeEventListener("click", clique, true);
      window.removeEventListener("submit", envio);
      window.removeEventListener("offline", caiu);
      window.removeEventListener("online", voltou);
      window.removeEventListener("pageshow", restaurada);
    };
  }, []);

  const para = indo?.para;
  useEffect(() => {
    if (para === undefined) return;
    const demora = setTimeout(() => setIndo((i) => i && { ...i, demora: true }), DEMORA_MS);
    const desiste = setTimeout(() => setIndo(null), DESISTE_MS);
    return () => { clearTimeout(demora); clearTimeout(desiste); };
  }, [para]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 print:hidden">
      {semRede ? (
        <p className="rounded-2xl bg-tinta px-5 py-3 text-center text-sm font-bold text-white shadow-lg">
          {semRede === "tentou" ? "Sem internet: a outra tela não abre agora. Esta continua como está." : "Sem internet. O que está na tela continua aqui."}
        </p>
      ) : indo && (
        <>
          <span aria-hidden className="fixed inset-x-0 top-0 h-1 overflow-hidden bg-azul-claro [animation:aparecer_.2s_.25s_both]"><span className="block h-full w-1/3 bg-azul [animation:correr_1.1s_ease-in-out_infinite]" /></span>
          <p className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-marinho px-5 py-3 text-sm font-bold text-white shadow-lg [animation:aparecer_.2s_.4s_both]">
            <span aria-hidden className="size-4 shrink-0 rounded-full border-2 border-white/35 border-t-white [animation:girar_.8s_linear_infinite]" />
            {indo.demora ? "Está demorando mais que o normal." : "Carregando…"}
            {indo.demora && indo.para && <button type="button" onClick={() => location.assign(indo.para)} className="underline underline-offset-2">Tentar de novo</button>}
          </p>
        </>
      )}
    </div>
  );
}
