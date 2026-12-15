"use client";
import { useState } from "react";

type Arq = { id: string; nome_original: string; mime: string; versao: number };

export function Visualizador({ arquivos }: { arquivos: Arq[] }) {
  const [atual, setAtual] = useState(0);
  const [giro, setGiro] = useState(0);
  const [zoom, setZoom] = useState(1);
  const a = arquivos[atual];
  const url = `/api/arquivos/${a.id}`;
  const imagem = a.mime.startsWith("image/") && a.mime !== "image/heic";

  return (
    <div className="flex h-full flex-col rounded-2xl border border-linha bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-linha px-3 py-2 text-sm">
        {arquivos.map((x, i) => (
          <button key={x.id} onClick={() => { setAtual(i); setGiro(0); setZoom(1); }} aria-pressed={i === atual}
            className={`rounded-lg px-3 py-1.5 font-bold ${i === atual ? "bg-marinho text-white" : "text-marinho hover:bg-azul-claro"}`}>
            Arquivo {i + 1}{x.versao > 1 ? ` (reenvio ${x.versao - 1})` : ""}
          </button>
        ))}
        <span className="ml-auto flex gap-1">
          {imagem && (
            <>
              <button onClick={() => setGiro((g) => (g + 90) % 360)} className="rounded-lg px-3 py-1.5 font-bold text-marinho hover:bg-azul-claro">Girar</button>
              <button onClick={() => setZoom((z) => Math.min(3, z + 0.5))} className="rounded-lg px-3 py-1.5 font-bold text-marinho hover:bg-azul-claro" aria-label="Aumentar zoom">+</button>
              <button onClick={() => setZoom((z) => Math.max(1, z - 0.5))} className="rounded-lg px-3 py-1.5 font-bold text-marinho hover:bg-azul-claro" aria-label="Diminuir zoom">−</button>
            </>
          )}
          <a href={url} target="_blank" rel="noreferrer" className="rounded-lg px-3 py-1.5 font-bold text-marinho hover:bg-azul-claro">Abrir em nova aba</a>
        </span>
      </div>
      <div className="min-h-[60vh] flex-1 overflow-auto bg-[#eef2f7]">
        {a.mime === "application/pdf" ? (
          <iframe src={url} title={`Documento: ${a.nome_original}`} className="h-full min-h-[70vh] w-full" />
        ) : imagem ? (
          <div className="grid min-h-full place-items-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Documento enviado: ${a.nome_original}`} style={{ transform: `rotate(${giro}deg) scale(${zoom})` }} className="max-h-[75vh] origin-center transition-transform" />
          </div>
        ) : (
          <p className="p-8 text-center text-suave">Este formato (HEIC) não abre no navegador. Use “Abrir em nova aba” para baixar.</p>
        )}
      </div>
    </div>
  );
}
