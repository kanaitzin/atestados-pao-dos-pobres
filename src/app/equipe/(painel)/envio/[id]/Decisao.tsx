"use client";
import { useAcao } from "@/components/useAcao";
import { useEffect, useRef, useState } from "react";
import { triar, type EstadoTriagem } from "./actions";

const SUGESTOES = [
  "A foto está cortada. Mande o documento inteiro aparecendo.",
  "Não dá para ler. Tire uma foto com mais luz e sem tremer.",
  "Falta a data no documento. Mande o documento com a data.",
  "As datas informadas não batem com as do documento. Confira e envie de novo.",
];

/**
 * Aceitar, pedir correção ou recusar.
 * Na página do envio, a ação leva ao próximo da fila ou de volta para a Triagem.
 * Na prévia da lista (aoDecidir), a página não muda: a lista se atualiza e a prévia decide o que mostrar.
 */
export function Decisao({ id, aoDecidir }: { id: string; aoDecidir?: (decisao: string) => void }) {
  const [estado, aoEnviar, enviando] = useAcao<EstadoTriagem>(triar, {});
  const [modo, setModo] = useState<"correcao" | "recusado" | null>(null);
  const [motivo, setMotivo] = useState("");
  // Ao passar para o próximo, os botões esperam um instante: um clique duplo não decide dois documentos.
  const [pronto, setPronto] = useState(!aoDecidir);
  useEffect(() => {
    const t = setTimeout(() => setPronto(true), 500);
    return () => clearTimeout(t);
  }, []);
  const avisar = useRef(aoDecidir);
  useEffect(() => { avisar.current = aoDecidir; });
  useEffect(() => { if (estado.feito) avisar.current?.(estado.feito); }, [estado]);
  const parado = enviando || !pronto || !!estado.feito;

  return (
    <form onSubmit={aoEnviar} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      {aoDecidir ? <input type="hidden" name="na_lista" value="1" /> : (
        <label className="flex min-h-9 items-center gap-2 text-sm text-suave">
          <input type="checkbox" name="seguir" value="1" defaultChecked className="size-5 accent-azul" />
          Depois de decidir, abrir o próximo da fila
        </label>
      )}
      {/* Em cima dos botões: embaixo, em tela baixa, o aviso ficaria fora da vista */}
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">{estado.erro}</p>}
      {!modo ? (
        <div className="grid gap-2">
          <button name="decisao" value="aceito" disabled={parado} className="botao w-full bg-ok text-sobre-ok hover:brightness-90">
            <span aria-hidden>✓</span> {enviando ? "Salvando…" : "Aceitar documento"}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={parado} onClick={() => setModo("correcao")} className="botao-secundario px-3">Pedir correção</button>
            <button type="button" disabled={parado} onClick={() => setModo("recusado")} className="botao-perigo px-3"><span aria-hidden>✕</span> Recusar</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-linha bg-fundo p-4">
          <label htmlFor="motivo" className="rotulo">{modo === "correcao" ? "O que o aprendiz precisa corrigir?" : "Por que está sendo recusado?"}</label>
          <textarea id="motivo" name="motivo" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} required className="campo py-3" autoFocus />
          {modo === "correcao" && (
            <div className="flex flex-wrap gap-1.5">
              {SUGESTOES.map((s) => (
                <button type="button" key={s} onClick={() => setMotivo(s)} className="rounded-xl border border-linha bg-superficie px-3 py-1.5 text-left text-sm text-marinho hover:border-azul">{s}</button>
              ))}
            </div>
          )}
          <p className="text-sm text-suave">O aprendiz vê essa mensagem em “Meus envios” e no e-mail. Não escreva o diagnóstico nem o CID.</p>
          <div className="flex flex-wrap gap-2">
            <button name="decisao" value={modo} disabled={parado || !motivo.trim()} className={modo === "correcao" ? "botao-primario flex-1 px-3" : "botao-perigo flex-1 px-3"}>
              {enviando ? "Salvando…" : modo === "correcao" ? "Pedir correção" : "Recusar documento"}
            </button>
            <button type="button" onClick={() => setModo(null)} className="botao-secundario">Cancelar</button>
          </div>
        </div>
      )}
    </form>
  );
}
