"use client";
import { MenuBaixar, TresFormatos } from "../MenuBaixar";

const COMPLETOS = [
  { formato: "pdf_completo", rotulo: "PDF completo", ajuda: "Um arquivo só: a relação e cada documento em seguida" },
  { formato: "docx_completo", rotulo: "Word completo", ajuda: "Relação em Word, com a pasta dos documentos originais" },
  { formato: "xlsx_completo", rotulo: "Excel completo", ajuda: "Planilha em Excel, com a pasta dos documentos originais" },
];

/** Baixa a lista inteira que está na tela (com os filtros). */
export function BaixarLista({ consulta, total, destaque }: { consulta: string; total: number; destaque: boolean }) {
  const endereco = (formato: string) => {
    const q = new URLSearchParams(consulta);
    q.set("formato", formato);
    return `/api/equipe/planilha?${q}`;
  };
  return (
    <MenuBaixar rotulo="Baixar esta lista" destaque={destaque} desativado={total === 0} espera="Pode levar alguns segundos quando há muitos documentos.">
      {(baixar) => (
        <>
          <p className="px-2 pb-1 text-sm font-bold text-suave">Com os documentos</p>
          {COMPLETOS.map((c) => (
            <button key={c.formato} type="button" onClick={() => baixar(endereco(c.formato), c.rotulo, `Atestados.${c.formato === "pdf_completo" ? "pdf" : "zip"}`)} className="block w-full rounded-lg px-2 py-2 text-left hover:bg-azul-claro">
              <span className="block font-bold text-marinho">{c.rotulo}</span>
              <span className="block text-sm text-suave">{c.ajuda}</span>
            </button>
          ))}
          <p className="mt-2 border-t border-linha px-2 pb-2 pt-3 text-sm font-bold text-suave">Só a lista, sem os documentos</p>
          <TresFormatos oQue="Só a lista" escolher={(formato, rotulo) => baixar(endereco(formato), rotulo, `Atestados.${formato}`)} />
        </>
      )}
    </MenuBaixar>
  );
}
