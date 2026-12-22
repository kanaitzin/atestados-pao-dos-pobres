"use client";
import { useState } from "react";
import { useAcao } from "@/components/useAcao";
import { formatarData, plural } from "@/lib/regras";
import { assinar } from "./actions";

export type ParaAssinar = { id: string; aprendizId: string; titulo: string; nome: string; emitidaEm: string; codigo: string; resumo: string };

export function FormAssinar({ lista, nome, cargo }: { lista: ParaAssinar[]; nome: string; cargo: string }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(assinar, {});
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const validas = marcadas.filter((id) => lista.some((d) => d.id === id)); // as que saíram da lista não contam
  const todas = validas.length === lista.length;
  return (
    <form onSubmit={aoEnviar} aria-busy={enviando} className="mt-5">
      <button type="button" onClick={() => setMarcadas(todas ? [] : lista.map((d) => d.id))} className="botao-secundario min-h-10 px-4 text-sm">{todas ? "Desmarcar todas" : "Marcar todas"}</button>
      <ul className="mt-3 divide-y divide-linha cartao">
        {lista.map((d) => (
          <li key={d.id} className="flex items-start gap-3 px-5 py-4">
            <input type="checkbox" id={`d-${d.id}`} name="ids" value={d.id} checked={validas.includes(d.id)}
              onChange={(e) => setMarcadas(e.target.checked ? [...validas, d.id] : validas.filter((x) => x !== d.id))} className="mt-1 size-5 shrink-0 accent-azul" />
            <div className="min-w-0 flex-1">
              <label htmlFor={`d-${d.id}`} className="font-bold text-marinho">{d.nome} · {d.titulo}</label>
              <p className="break-words text-suave">{d.resumo}</p>
              <p className="text-sm text-suave">Emitida em {formatarData(d.emitidaEm)}. Código <span className="whitespace-nowrap">{d.codigo}</span></p>
            </div>
            <a href={`/api/declaracao?aprendiz=${d.aprendizId}&id=${d.id}`} aria-label={`Ver a folha: ${d.nome}, ${d.titulo}`} className="shrink-0 py-0.5 font-bold text-azul underline underline-offset-2">Ver a folha</a>
          </li>
        ))}
      </ul>
      <div className="mt-4 cartao p-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="conferi" className="mt-0.5 size-5 shrink-0 accent-azul" />
          <span>Conferi as declarações marcadas e assino como <strong className="text-marinho">{nome}, {cargo}</strong>.</span>
        </label>
        {estado.erro && !enviando && <p role="alert" className="mt-3 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
        <button disabled={enviando || !validas.length} className="botao-primario mt-4">{enviando ? "Assinando…" : validas.length ? `Assinar ${plural(validas.length, "declaração", "declarações")}` : "Assinar"}</button>
      </div>
    </form>
  );
}
