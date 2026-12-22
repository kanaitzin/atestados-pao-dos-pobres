"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Foto } from "@/components/Foto";
import { Decisao } from "../envio/[id]/Decisao";

export type DadosPrevia = {
  id: string; nome: string; protocolo: string; documento: string; periodo: string; noPrazo: boolean;
  empresa: string | null; turma: string | null; observacao: string | null; sobreposto: string | null;
  arquivos: { id: string; mime: string }[];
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

/** Olhinho da lista: miniatura do documento. Um clique abre a prévia com todos os arquivos do envio. */
export function Olhinho({ nome, arquivos, abrir }: { nome: string; arquivos: DadosPrevia["arquivos"]; abrir: () => void }) {
  const primeiro = arquivos[0];
  const n = arquivos.length;
  if (!primeiro) return <span className="grid size-14 place-items-center rounded-lg border border-dashed border-linha text-center text-xs leading-tight text-suave">Sem arquivo</span>;
  return (
    <button
      type="button"
      onClick={abrir}
      aria-label={`Ver o documento de ${nome}${n > 1 ? `, ${n} arquivos` : ""}`}
      title="Ver o documento"
      className="group relative block size-14 overflow-hidden rounded-lg border border-linha bg-fundo hover:border-azul focus-visible:border-azul"
    >
      {ehImagem(primeiro.mime) || primeiro.mime === "application/pdf" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/arquivos/${primeiro.id}?miniatura`} alt="" loading="lazy" className="size-full object-cover transition-transform group-hover:scale-110" />
      ) : (
        <span data-rotulo={rotuloTipo(primeiro.mime)} className="grid size-full place-items-center text-xs font-bold text-marinho after:content-[attr(data-rotulo)]" />
      )}
      <span className="absolute bottom-0 left-0 grid size-5 place-items-center rounded-tr-md bg-principal text-sobre"><Olho /></span>
      {primeiro.mime === "application/pdf" && <span data-rotulo="PDF" className="absolute right-0 top-0 rounded-bl-md bg-noite px-1 text-[10px] font-bold text-white after:content-[attr(data-rotulo)]" />}
      {n > 1 && <span data-rotulo={n} className="absolute bottom-0 right-0 rounded-tl-md bg-noite px-1 text-[10px] font-bold text-white after:content-[attr(data-rotulo)]" />}
    </button>
  );
}

const BOTAO_REDONDO = "grid size-11 shrink-0 place-items-center rounded-full border border-linha bg-superficie text-lg font-bold text-marinho hover:border-azul disabled:opacity-40";

/**
 * Janela com todos os arquivos do envio (frente, verso, PDF), sem sair da lista. Anterior e Próximo
 * (ou as setas do teclado) andam pela lista na ordem da tela. Na Triagem, dá para decidir ali mesmo.
 */
export function JanelaPrevia({ d, lugar, temAnterior, temProximo, triagem, seguir, setSeguir, recado, ir, aoDecidir, fechar, endereco }: {
  d: DadosPrevia; lugar: string | null; temAnterior: boolean; temProximo: boolean; triagem: boolean; seguir: boolean; setSeguir: (v: boolean) => void;
  recado: React.ReactNode; ir: (passo: 1 | -1) => void; aoDecidir: (decisao: string) => void; fechar: () => void; endereco: string;
}) {
  const janela = useRef<HTMLDialogElement>(null);
  const rolagem = useRef<HTMLDivElement>(null);
  useEffect(() => { janela.current?.showModal(); }, []);
  // Ao trocar de documento, volta para o alto
  useEffect(() => { rolagem.current?.scrollTo(0, 0); rolagem.current?.firstElementChild?.scrollTo(0, 0); }, [d.id]);
  // O botão clicado pode ter sumido ou ficado desligado: o foco volta para a janela, e as setas continuam valendo
  useEffect(() => {
    const foco = document.activeElement as HTMLButtonElement | null;
    if (!foco || foco === document.body || foco.disabled || !janela.current?.contains(foco)) janela.current?.focus();
  }, [d.id]);
  const n = d.arquivos.length;

  const tecla = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("textarea, input, [role=group]") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight" && temProximo) ir(1);
    if (e.key === "ArrowLeft" && temAnterior) ir(-1);
  };

  return (
    <dialog
      ref={janela}
      tabIndex={-1}
      onClose={fechar}
      onKeyDown={tecla}
      aria-label={`Documento de ${d.nome}`}
      onClick={(e) => { if (e.target === janela.current) janela.current?.close(); }}
      className="m-auto w-[min(80rem,calc(100vw-1rem))] max-w-none max-h-[calc(100dvh-1rem)] overflow-hidden rounded-2xl border border-linha bg-superficie p-0 text-tinta outline-none backdrop:bg-black/55 sm:w-[min(80rem,calc(100vw-2rem))]"
    >
      <div className="flex items-center gap-2 border-b border-linha px-3 py-2 sm:px-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-extrabold sm:text-xl">{d.nome}</h2>
          <p className="truncate text-sm text-suave">{d.protocolo}{lugar && ` · ${lugar}`}</p>
        </div>
        <button type="button" onClick={() => ir(-1)} disabled={!temAnterior} aria-label="Documento anterior" title="Anterior (seta para a esquerda)" className={BOTAO_REDONDO}><span aria-hidden>←</span></button>
        <button type="button" onClick={() => ir(1)} disabled={!temProximo} aria-label="Próximo documento" title="Próximo (seta para a direita)" className={BOTAO_REDONDO}><span aria-hidden>→</span></button>
        <button type="button" onClick={() => janela.current?.close()} aria-label="Fechar prévia" className={BOTAO_REDONDO}><span aria-hidden>✕</span></button>
      </div>
      <div ref={rolagem} className="grid max-h-[calc(100dvh-5.25rem)] overflow-y-auto lg:h-[calc(100dvh-6.25rem)] lg:grid-cols-[1fr_22rem] lg:overflow-hidden">
        <div className="space-y-4 bg-superficie2 p-2 sm:p-3 lg:overflow-y-auto">
          {n === 0 && <p className="p-10 text-center text-suave">Este envio não tem mais arquivo guardado.</p>}
          {d.arquivos.map((a, i) => {
            const url = `/api/arquivos/${a.id}`;
            const cabecalho = (
              <>
                <span className="mr-2 font-bold text-marinho">Arquivo {i + 1} de {n} <span className="font-normal text-suave">· {rotuloTipo(a.mime)}</span></span>
                <a href={url} target="_blank" rel="noopener" className="inline-flex min-h-9 items-center px-1 font-bold text-azul underline underline-offset-2">Abrir em outra aba</a>
                <a href={`${url}?baixar`} className="inline-flex min-h-9 items-center px-1 font-bold text-azul underline underline-offset-2">Baixar</a>
              </>
            );
            return (
              <figure key={a.id} className="overflow-hidden rounded-xl bg-superficie">
                {ehImagem(a.mime) ? (
                  <Foto src={url} alt={`Arquivo ${i + 1} do documento enviado por ${d.nome}`} altura={0.72}>{cabecalho}</Foto>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-x-1 border-b border-linha px-3 py-1.5 text-sm">{cabecalho}</div>
                    {a.mime === "application/pdf"
                      ? <iframe src={url} title={`Arquivo ${i + 1} de ${d.nome}`} className="h-[55vh] w-full lg:h-[calc(100dvh-10.5rem)]" />
                      : <p className="p-8 text-center text-suave">Este formato (HEIC) não abre no navegador. Use o botão Baixar.</p>}
                  </>
                )}
              </figure>
            );
          })}
        </div>
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:overflow-y-auto">
          {recado}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-suave">Documento</dt><dd className="font-bold text-marinho">{d.documento}</dd>
            <dt className="text-suave">Período</dt><dd className="font-bold text-marinho">{d.periodo}</dd>
            <dt className="text-suave">Turma</dt><dd className="font-bold text-marinho">{d.turma ?? "Sem turma"}</dd>
            <dt className="text-suave">Empresa</dt><dd className="font-bold text-marinho">{d.empresa ?? "Sem empresa"}</dd>
            <dt className="text-suave">Prazo</dt><dd className={`font-bold ${d.noPrazo ? "text-ok" : "text-aviso"}`}>{d.noPrazo ? "No prazo de 48 horas" : "Fora do prazo de 48 horas"}</dd>
          </dl>
          {d.observacao && <div className="rounded-xl bg-azul-claro/60 px-3 py-2 text-sm"><p className="font-bold text-marinho">Recado do aprendiz</p><p>“{d.observacao}”</p></div>}
          {d.sobreposto && <p className="rounded-xl bg-aviso-fundo px-3 py-2 text-sm text-aviso"><strong>Pode ser repetido:</strong> o {d.sobreposto}, do mesmo aprendiz, cobre algum destes dias.</p>}
          {n > 1 && <p className="rounded-xl bg-azul-claro px-3 py-2 text-sm text-marinho">Este envio tem {n} arquivos. Role a área do documento para ver todos.</p>}
          {triagem && (
            <>
              <Decisao key={d.id} id={d.id} aoDecidir={aoDecidir} />
              <label className="flex min-h-9 items-center gap-2 text-sm text-suave">
                <input type="checkbox" checked={seguir} onChange={(e) => setSeguir(e.target.checked)} className="size-5 accent-azul" />
                Depois de decidir, mostrar o próximo
              </label>
            </>
          )}
          <Link href={endereco} className="mt-auto inline-flex min-h-9 items-center text-sm font-bold text-azul underline underline-offset-2">
            Abrir o envio completo, com histórico
          </Link>
        </div>
      </div>
    </dialog>
  );
}
