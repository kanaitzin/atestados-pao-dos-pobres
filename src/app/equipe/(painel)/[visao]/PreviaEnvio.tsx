"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Decisao } from "../envio/[id]/Decisao";

export type DadosPrevia = {
  id: string; nome: string; protocolo: string; documento: string; periodo: string; noPrazo: boolean;
  empresa: string | null; turma: string | null; arquivos: { id: string; mime: string }[];
};

const ehImagem = (mime: string) => mime.startsWith("image/") && mime !== "image/heic";
const rotuloTipo = (mime: string) => (mime === "application/pdf" ? "PDF" : mime === "image/heic" ? "HEIC" : "Foto");

function Olho() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * Olhinho da lista: miniatura do documento. Um clique abre todos os arquivos do envio
 * juntos (frente, verso, PDF), na própria tela. Na Triagem, com Aceitar, Pedir correção e Recusar.
 */
export function PreviaEnvio({ d, triagem }: { d: DadosPrevia; triagem: boolean }) {
  const janela = useRef<HTMLDialogElement>(null);
  // Os arquivos só carregam quando a prévia abre: a lista não baixa nada escondido.
  const [aberta, setAberta] = useState(false);
  useEffect(() => { if (aberta) janela.current?.showModal(); }, [aberta]);
  const primeiro = d.arquivos[0];
  const n = d.arquivos.length;

  if (!primeiro) return <span className="grid size-12 place-items-center rounded-lg border border-dashed border-linha text-center text-[10px] leading-tight text-suave">Sem arquivo</span>;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberta(true)}
        aria-label={`Ver o documento de ${d.nome}${n > 1 ? `, ${n} arquivos` : ""}`}
        title="Ver o documento"
        className="group relative block size-12 overflow-hidden rounded-lg border border-linha bg-fundo hover:border-azul focus-visible:border-azul"
      >
        {ehImagem(primeiro.mime) || primeiro.mime === "application/pdf" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/arquivos/${primeiro.id}?miniatura`} alt="" loading="lazy" className="size-full object-cover transition-transform group-hover:scale-110" />
        ) : (
          <span data-rotulo={rotuloTipo(primeiro.mime)} className="grid size-full place-items-center text-xs font-bold text-marinho after:content-[attr(data-rotulo)]" />
        )}
        <span className="absolute bottom-0 left-0 grid size-5 place-items-center rounded-tr-md bg-azul text-white"><Olho /></span>
        {primeiro.mime === "application/pdf" && <span data-rotulo="PDF" className="absolute right-0 top-0 rounded-bl-md bg-marinho px-1 text-[9px] font-bold text-white after:content-[attr(data-rotulo)]" />}
        {n > 1 && <span data-rotulo={n} className="absolute bottom-0 right-0 rounded-tl-md bg-marinho px-1 text-[10px] font-bold text-white after:content-[attr(data-rotulo)]" />}
      </button>

      {aberta && (
        <dialog
          ref={janela}
          onClose={() => setAberta(false)}
          aria-label={`Documento de ${d.nome}`}
          onClick={(e) => { if (e.target === janela.current) janela.current?.close(); }}
          className="m-auto w-[min(76rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-hidden rounded-2xl border border-linha bg-white p-0 text-tinta backdrop:bg-marinho/60"
        >
          {/* No celular o ✕ fica sempre no alto; no computador ele está no painel ao lado */}
          <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia"
            className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full border border-linha bg-white text-lg font-bold text-marinho shadow lg:hidden">
            ✕
          </button>
          <div className="grid max-h-[calc(100dvh-2rem)] overflow-y-auto lg:grid-cols-[1fr_22rem] lg:overflow-hidden">
            <div className="space-y-4 bg-[#eef2f7] p-3 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
              {d.arquivos.map((a, i) => {
                const url = `/api/arquivos/${a.id}`;
                return (
                  <figure key={a.id} className="overflow-hidden rounded-xl bg-white">
                    <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-linha px-3 py-2 text-sm">
                      <span className="font-bold text-marinho">Arquivo {i + 1} de {n} <span className="font-normal text-suave">· {rotuloTipo(a.mime)}</span></span>
                      <span className="flex gap-3">
                        <a href={url} target="_blank" rel="noopener" className="font-bold text-azul underline underline-offset-2">Abrir em outra aba</a>
                        <a href={`${url}?baixar`} className="font-bold text-azul underline underline-offset-2">Baixar</a>
                      </span>
                    </figcaption>
                    {a.mime === "application/pdf" ? (
                      <iframe src={url} title={`Arquivo ${i + 1} de ${d.nome}`} className="h-[55vh] w-full lg:h-[72vh]" />
                    ) : ehImagem(a.mime) ? (
                      <div className="grid place-items-center p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt={`Arquivo ${i + 1} do documento enviado por ${d.nome}`} className="max-h-[60vh] max-w-full object-contain lg:max-h-[75vh]" />
                      </div>
                    ) : (
                      <p className="p-8 text-center text-suave">Este formato (HEIC) não abre no navegador. Use o botão Baixar.</p>
                    )}
                  </figure>
                );
              })}
            </div>
            <div className="flex flex-col gap-4 p-5 lg:overflow-auto">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">{d.nome}</h2>
                  <p className="text-sm text-suave">{d.protocolo}</p>
                </div>
                <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia"
                  className="hidden size-9 shrink-0 place-items-center rounded-full border border-linha text-lg font-bold text-marinho hover:border-azul lg:grid">
                  ✕
                </button>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-suave">Documento</dt><dd className="font-bold text-marinho">{d.documento}</dd>
                <dt className="text-suave">Período</dt><dd className="font-bold text-marinho">{d.periodo}</dd>
                <dt className="text-suave">Turma</dt><dd className="font-bold text-marinho">{d.turma ?? "Sem turma"}</dd>
                <dt className="text-suave">Empresa</dt><dd className="font-bold text-marinho">{d.empresa ?? "Sem empresa"}</dd>
                <dt className="text-suave">Prazo</dt><dd className={`font-bold ${d.noPrazo ? "text-ok" : "text-aviso"}`}>{d.noPrazo ? "No prazo de 48 horas" : "Fora do prazo de 48 horas"}</dd>
              </dl>
              {n > 1 && <p className="rounded-xl bg-azul-claro px-3 py-2 text-sm text-marinho">Este envio tem {n} arquivos. Role a área do documento para ver todos.</p>}
              {triagem && <Decisao id={d.id} naLista />}
              <Link href={`/equipe/envio/${d.id}`} className="mt-auto text-sm font-bold text-azul underline underline-offset-2">
                Abrir o envio completo (girar, ampliar e histórico)
              </Link>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
