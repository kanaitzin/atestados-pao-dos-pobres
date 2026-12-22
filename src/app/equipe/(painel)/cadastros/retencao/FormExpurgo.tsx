"use client";
import { plural } from "@/lib/regras";
import { useAcao } from "@/components/useAcao";
import { expurgarAgora } from "./actions";

export function FormExpurgo({ envios }: { envios: number }) {
  const [estado, aoEnviar, rodando] = useAcao(expurgarAgora, {});
  return (
    <form onSubmit={aoEnviar} className="mt-5 space-y-3 border-t border-linha pt-4">
      <label className="flex items-start gap-2">
        <input type="checkbox" name="entendo" required className="mt-1 size-5 accent-erro" />
        <span>Entendo que os arquivos de {plural(envios, "envio", "envios")} serão apagados e que <strong>não dá para desfazer</strong>.</span>
      </label>
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
      <button disabled={rodando} className="botao-perigo">{rodando ? "Expurgando…" : "Expurgar agora"}</button>
    </form>
  );
}
