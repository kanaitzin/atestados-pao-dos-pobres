"use client";
import { useState } from "react";
import { Foto } from "@/components/Foto";

type Arq = { id: string; nome_original: string; mime: string; versao: number };

export function Visualizador({ arquivos }: { arquivos: Arq[] }) {
  const [atual, setAtual] = useState(0);
  const a = arquivos[atual];
  const url = `/api/arquivos/${a.id}`;
  const imagem = a.mime.startsWith("image/") && a.mime !== "image/heic";

  return (
    <div className="self-start overflow-hidden rounded-2xl border border-linha bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-linha px-3 py-2 text-sm">
        {arquivos.map((x, i) => (
          <button key={x.id} type="button" onClick={() => setAtual(i)} aria-pressed={i === atual}
            className={`min-h-9 rounded-lg px-3 font-bold ${i === atual ? "bg-marinho text-white" : "text-marinho hover:bg-azul-claro"}`}>
            Arquivo {i + 1}{x.versao > 1 ? ` (reenvio ${x.versao - 1})` : ""}
          </button>
        ))}
        <span className="ml-auto flex gap-4 px-1">
          <a href={url} target="_blank" rel="noopener" className="font-bold text-azul underline underline-offset-2">Abrir em outra aba</a>
          <a href={`${url}?baixar`} className="font-bold text-azul underline underline-offset-2">Baixar</a>
        </span>
      </div>
      <div className="bg-[#eef2f7]">
        {a.mime === "application/pdf" ? (
          <iframe src={url} title={`Documento: ${a.nome_original}`} className="h-[78vh] w-full" />
        ) : imagem ? (
          <div className="[&>div:first-child]:bg-white"><Foto key={a.id} src={url} alt={`Documento enviado: ${a.nome_original}`} /></div>
        ) : (
          <p className="p-8 text-center text-suave">Este formato (HEIC) não abre no navegador. Use “Baixar”.</p>
        )}
      </div>
    </div>
  );
}
