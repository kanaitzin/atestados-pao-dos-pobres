"use client";
import { useState } from "react";
import { useAcao } from "@/components/useAcao";
import { ANEXO_MB, MAX_TEXTO } from "@/lib/pedidos";
import { reabrirPedido, responder } from "./actions";

export function Responder({ id, de, resposta, nome, anexo }: { id: string; de: "aberto" | "andamento"; resposta: string | null; nome: string; anexo: string | null }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(responder, {});
  const [grande, setGrande] = useState(false); // avisa antes de mandar: a hospedagem corta pedidos maiores, sem explicar
  return (
    <form onSubmit={(e) => (grande ? e.preventDefault() : aoEnviar(e))} aria-busy={enviando} className="mt-4 border-t border-linha pt-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="de" value={de} />
      <label htmlFor={`resposta-${id}`} className="rotulo">Resposta para {nome.split(" ")[0]}</label>
      <textarea id={`resposta-${id}`} name="resposta" rows={2} maxLength={MAX_TEXTO} defaultValue={resposta ?? ""} placeholder="Ex.: Pode buscar na secretaria, das 8h às 17h." className="campo py-3" />
      <div className="mt-3">
        <label htmlFor={`anexo-${id}`} className="rotulo">{anexo ? "Trocar o documento" : "Anexar documento"} <span className="font-normal text-suave">(opcional)</span></label>
        {anexo && (
          <p className="mb-2 text-sm">
            <a href={`/api/pedidos/${id}/anexo`} className="break-words font-bold text-azul underline underline-offset-2">{anexo}</a>
            <label className="mt-1 flex items-center gap-2"><input type="checkbox" name="tirar_anexo" className="size-4 accent-azul" /> Tirar este documento da resposta</label>
          </p>
        )}
        <input id={`anexo-${id}`} name="anexo" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" aria-describedby={`ajuda-${id}`}
          onChange={(e) => setGrande((e.target.files?.[0]?.size ?? 0) > ANEXO_MB * 1024 * 1024)}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-azul-claro file:px-4 file:py-2 file:font-bold file:text-marinho" />
        <p id={`ajuda-${id}`} className="ajuda">PDF ou foto, até {ANEXO_MB} MB. O aprendiz baixa pelo celular depois que você clicar em “Está pronto”.</p>
        {grande && <p role="alert" className="mt-2 rounded-xl bg-erro-fundo px-4 py-3 text-erro">O documento passa de {ANEXO_MB} MB. Escolha um arquivo menor.</p>}
      </div>
      {estado.erro && !enviando && <p role="alert" className="mt-2 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button name="situacao" value="pronto" disabled={enviando} className="botao-primario">Está pronto</button>
        <button name="situacao" value="andamento" disabled={enviando} className="botao-secundario">{de === "aberto" ? "Estamos fazendo" : "Só atualizar a resposta"}</button>
        <button name="situacao" value="recusado" disabled={enviando} className="botao-perigo">Não foi possível</button>
      </div>
    </form>
  );
}

export function ReabrirPedido({ id, rotulo }: { id: string; rotulo: string }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(reabrirPedido, {});
  return (
    <form onSubmit={aoEnviar} className="mt-3">
      <input type="hidden" name="id" value={id} />
      <button disabled={enviando} aria-label={`Reabrir pedido: ${rotulo}`} className="botao-secundario min-h-10 px-4 text-sm">Reabrir</button>
      {estado.erro && <p role="alert" className="mt-2 text-sm text-erro">{estado.erro}</p>}
    </form>
  );
}
