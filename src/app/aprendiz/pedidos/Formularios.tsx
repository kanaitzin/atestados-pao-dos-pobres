"use client";
import Link from "next/link";
import { useState } from "react";
import { useAcao } from "@/components/useAcao";
import { MAX_TEXTO, TIPOS_PEDIDO, type TipoPedido } from "@/lib/pedidos";
import { cancelar, pedir, type EstadoPedido } from "./actions";

export function FormPedido({ inicial }: { inicial: TipoPedido | "" }) {
  const [estado, aoEnviar, enviando] = useAcao<EstadoPedido>(pedir, {});
  return (
    <form onSubmit={aoEnviar} aria-busy={enviando}>
      {/* A chave muda a cada pedido aceito: os campos voltam vazios. Com erro, continuam como estavam. */}
      <Campos key={estado.vez ?? 0} inicial={estado.vez ? "" : inicial} />
      {estado.erro && !enviando && <p role="alert" className="mt-4 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
      <p role="status" className="[&:not(:empty)]:mt-4 [&:not(:empty)]:rounded-xl [&:not(:empty)]:bg-ok-fundo [&:not(:empty)]:px-4 [&:not(:empty)]:py-3 font-bold text-ok">
        {estado.vez && !enviando ? "Pedido enviado! Acompanhe na lista abaixo." : ""}
      </p>
      <button disabled={enviando} className="botao-primario mt-4 w-full">{enviando ? "Enviando…" : "Enviar pedido"}</button>
    </form>
  );
}

function Campos({ inicial }: { inicial: TipoPedido | "" }) {
  const [tipo, setTipo] = useState(inicial);
  const t = tipo ? TIPOS_PEDIDO[tipo] : null;
  return (
    <>
      <label htmlFor="tipo" className="rotulo">O que você precisa?</label>
      <select id="tipo" name="tipo" required value={tipo} onChange={(e) => setTipo(e.target.value as TipoPedido | "")} className="campo">
        <option value="" disabled>Escolha</option>
        {Object.entries(TIPOS_PEDIDO).map(([v, { rotulo }]) => <option key={v} value={v}>{rotulo}</option>)}
      </select>
      {t && (
        <div className="mt-4">
          <label htmlFor="detalhe" className="rotulo">{t.pergunta}{!t.precisa && <span className="font-normal text-suave"> (se quiser)</span>}</label>
          <textarea id="detalhe" name="detalhe" rows={3} required={t.precisa} maxLength={MAX_TEXTO} aria-describedby="detalhe-ajuda" className="campo py-3" />
          <p id="detalhe-ajuda" className="ajuda">
            Não escreva nada de saúde aqui. Atestado vai em <Link href="/aprendiz/enviar" className="underline underline-offset-2">Enviar novo documento</Link>.
          </p>
        </div>
      )}
    </>
  );
}

export function Cancelar({ id, rotulo }: { id: string; rotulo: string }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(cancelar, {});
  return (
    <form onSubmit={aoEnviar}>
      <input type="hidden" name="id" value={id} />
      <button disabled={enviando} aria-label={`Cancelar pedido: ${rotulo}`} className="min-h-11 text-sm text-suave underline underline-offset-2">{enviando ? "Cancelando…" : "Cancelar pedido"}</button>
      {estado.erro && <p role="alert" className="text-sm text-erro">{estado.erro}</p>}
    </form>
  );
}
