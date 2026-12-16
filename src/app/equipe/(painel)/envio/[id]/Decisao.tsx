"use client";
import { useAcao } from "@/components/useAcao";
import { useState } from "react";
import { triar } from "./actions";

const SUGESTOES = [
  "A foto está cortada. Mande o documento inteiro aparecendo.",
  "Não dá para ler. Tire uma foto com mais luz e sem tremer.",
  "Falta a data no documento. Mande o documento com a data.",
  "As datas informadas não batem com as do documento. Confira e envie de novo.",
];

/** naLista: usada na prévia da Triagem; sem "abrir o próximo", porque depois de decidir volta para a lista. */
export function Decisao({ id, naLista = false }: { id: string; naLista?: boolean }) {
  const [estado, aoEnviar, enviando] = useAcao(triar, {});
  const [modo, setModo] = useState<"correcao" | "recusado" | null>(null);
  const [motivo, setMotivo] = useState("");

  return (
    <form onSubmit={aoEnviar} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      {!naLista && (
        <label className="flex items-center gap-2 text-sm text-suave">
          <input type="checkbox" name="seguir" value="1" defaultChecked className="size-4 accent-azul" />
          Depois de decidir, abrir o próximo da fila
        </label>
      )}
      {!modo ? (
        <div className="grid gap-2">
          <button name="decisao" value="aceito" disabled={enviando} className="botao-primario w-full bg-ok hover:bg-ok/90">
            <span aria-hidden>✓</span> Aceitar documento
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setModo("correcao")} className="botao-secundario">Pedir correção</button>
            <button type="button" onClick={() => setModo("recusado")} className="botao-perigo"><span aria-hidden>✕</span> Recusar</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-linha bg-fundo p-4">
          <label htmlFor="motivo" className="rotulo">{modo === "correcao" ? "O que o aprendiz precisa corrigir?" : "Por que está sendo recusado?"}</label>
          <textarea id="motivo" name="motivo" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} required className="campo py-3" autoFocus />
          {modo === "correcao" && (
            <div className="flex flex-wrap gap-1.5">
              {SUGESTOES.map((s) => (
                <button type="button" key={s} onClick={() => setMotivo(s)} className="rounded-full border border-linha bg-white px-3 py-1 text-left text-xs text-marinho hover:border-azul">{s}</button>
              ))}
            </div>
          )}
          <p className="text-sm text-suave">O aprendiz vê essa mensagem em “Meus envios”.</p>
          <div className="flex gap-2">
            <button name="decisao" value={modo} disabled={enviando || !motivo.trim()} className={modo === "correcao" ? "botao-primario flex-1" : "botao-perigo flex-1"}>
              {modo === "correcao" ? "Pedir correção" : "Recusar documento"}
            </button>
            <button type="button" onClick={() => setModo(null)} className="botao-secundario">Cancelar</button>
          </div>
        </div>
      )}
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">{estado.erro}</p>}
    </form>
  );
}
