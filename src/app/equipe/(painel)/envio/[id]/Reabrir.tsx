"use client";
import { useAcao } from "@/components/useAcao";
import { reabrir } from "./actions";

/** Para quando alguém clicou errado: o envio volta para a Triagem, com o registro de quem reabriu. */
export function Reabrir({ id, avisado }: { id: string; avisado: boolean }) {
  const [estado, aoEnviar, enviando] = useAcao(reabrir, {});
  return (
    <form onSubmit={aoEnviar} className="rounded-2xl border border-linha bg-white p-4">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-suave">
        Decisão errada? O envio volta para a Triagem e pode ser decidido de novo.
        {avisado && " O aprendiz já recebeu o aviso por e-mail."}
      </p>
      <button disabled={enviando} className="botao-secundario mt-3 min-h-10 w-full text-sm">{enviando ? "Voltando…" : "Voltar para a Triagem"}</button>
      {estado.erro && <p role="alert" className="mt-3 rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">{estado.erro}</p>}
    </form>
  );
}
