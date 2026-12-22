"use client";
import { useAcao } from "@/components/useAcao";
import { MAX_TEXTO } from "@/lib/pedidos";
import { reabrirPedido, responder } from "./actions";

export function Responder({ id, de, resposta, nome }: { id: string; de: "aberto" | "andamento"; resposta: string | null; nome: string }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(responder, {});
  return (
    <form onSubmit={aoEnviar} aria-busy={enviando} className="mt-4 border-t border-linha pt-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="de" value={de} />
      <label htmlFor={`resposta-${id}`} className="rotulo">Resposta para {nome.split(" ")[0]}</label>
      <textarea id={`resposta-${id}`} name="resposta" rows={2} maxLength={MAX_TEXTO} defaultValue={resposta ?? ""} placeholder="Ex.: Pode buscar na secretaria, das 8h às 17h." className="campo py-3" />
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
