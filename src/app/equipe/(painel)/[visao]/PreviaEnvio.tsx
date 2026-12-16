"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Decisao } from "../envio/[id]/Decisao";

export type DadosPrevia = {
  id: string; nome: string; protocolo: string; documento: string; periodo: string; noPrazo: boolean;
  previaId: string | null; previaMime: string | null; nArquivos: number;
};

const ehImagem = (mime: string | null) => !!mime && mime.startsWith("image/") && mime !== "image/heic";

/**
 * Miniatura do documento na lista. Um clique abre a prévia grande na própria tela;
 * na Triagem, com Aceitar e Pedir correção ou Recusar ali mesmo.
 */
export function PreviaEnvio({ d, triagem }: { d: DadosPrevia; triagem: boolean }) {
  const janela = useRef<HTMLDialogElement>(null);
  // O documento só é carregado quando a prévia abre: a lista não baixa nada escondido.
  const [aberta, setAberta] = useState(false);
  useEffect(() => { if (aberta) janela.current?.showModal(); }, [aberta]);
  const url = d.previaId ? `/api/arquivos/${d.previaId}` : null;

  if (!url) return <span className="grid size-12 place-items-center rounded-lg border border-dashed border-linha text-[10px] text-suave">Sem arquivo</span>;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        aria-label={`Ver prévia do documento de ${d.nome}${d.nArquivos > 1 ? `, ${d.nArquivos} arquivos` : ""}`}
        className="group relative block size-12 overflow-hidden rounded-lg border border-linha bg-fundo hover:border-azul"
      >
        {ehImagem(d.previaMime) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${url}?miniatura`} alt="" loading="lazy" className="size-full object-cover transition-transform group-hover:scale-110" />
        ) : (
          <span data-rotulo={d.previaMime === "application/pdf" ? "PDF" : "HEIC"} className="grid size-full place-items-center text-xs font-bold text-marinho after:content-[attr(data-rotulo)]" />
        )}
        {d.nArquivos > 1 && <span data-rotulo={d.nArquivos} className="absolute bottom-0 right-0 rounded-tl-md bg-marinho px-1 text-[10px] font-bold text-white after:content-[attr(data-rotulo)]" />}
      </button>

      {aberta && (
        <dialog
          ref={janela}
          onClose={() => setAberta(false)}
          aria-label={`Prévia: ${d.nome}`}
          onClick={(e) => { if (e.target === janela.current) janela.current?.close(); }}
          className="m-auto w-[min(72rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl border border-linha bg-white p-0 text-tinta backdrop:bg-marinho/60"
        >
          {/* No celular o ✕ fica sempre no alto; no computador ele está no painel ao lado */}
          <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia"
            className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full border border-linha bg-white text-lg font-bold text-marinho shadow lg:hidden">
            ✕
          </button>
          <div className="grid max-h-[calc(100dvh-2rem)] overflow-y-auto lg:grid-cols-[1fr_22rem] lg:overflow-hidden">
            <div className="min-h-[40vh] overflow-auto bg-[#eef2f7] lg:min-h-[50vh]">
              {d.previaMime === "application/pdf" ? (
                <div className="flex h-full flex-col">
                  <iframe src={url} title={`Documento de ${d.nome}`} className="h-[55vh] w-full lg:h-[70vh]" />
                  <a href={url} target="_blank" rel="noopener" className="p-3 text-center text-sm font-bold text-azul underline underline-offset-2">Abrir o PDF em outra aba</a>
                </div>
              ) : ehImagem(d.previaMime) ? (
                <div className="grid min-h-full place-items-center p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Documento enviado por ${d.nome}`} className="max-h-[55vh] max-w-full object-contain lg:max-h-[75vh]" />
                </div>
              ) : (
                <p className="p-8 text-center text-suave">Este formato (HEIC) não abre no navegador. Abra o envio completo para baixar.</p>
              )}
            </div>
            <div className="flex flex-col gap-4 p-5 lg:overflow-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">{d.nome}</h2>
                  <p className="text-sm text-suave">{d.protocolo}</p>
                </div>
                <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia"
                  className="hidden size-9 lg:grid shrink-0 place-items-center rounded-full border border-linha text-lg font-bold text-marinho hover:border-azul">
                  ✕
                </button>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-suave">Documento</dt><dd className="font-bold text-marinho">{d.documento}</dd>
                <dt className="text-suave">Período</dt><dd className="font-bold text-marinho">{d.periodo}</dd>
                <dt className="text-suave">Prazo</dt><dd className={`font-bold ${d.noPrazo ? "text-ok" : "text-aviso"}`}>{d.noPrazo ? "No prazo de 48 horas" : "Fora do prazo de 48 horas"}</dd>
              </dl>
              {d.nArquivos > 1 && <p className="rounded-xl bg-azul-claro px-3 py-2 text-sm text-marinho">Este envio tem {d.nArquivos} arquivos. A prévia mostra o primeiro.</p>}
              {triagem && <Decisao id={d.id} naLista />}
              <Link href={`/equipe/envio/${d.id}`} className="mt-auto text-sm font-bold text-azul underline underline-offset-2">
                Abrir o envio completo (todos os arquivos, girar e ampliar)
              </Link>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
