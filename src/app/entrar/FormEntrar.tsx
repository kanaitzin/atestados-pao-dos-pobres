"use client";
import { useAcao } from "@/components/useAcao";

import { mascaraData } from "@/lib/regras";
import { entrar, type EstadoEntrar } from "./actions";

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

export function FormEntrar({ corrigir }: { corrigir?: string }) {
  const [estado, aoEnviar, enviando] = useAcao(entrar, {} as EstadoEntrar);
  return (
    <form onSubmit={aoEnviar} className="mt-8 space-y-5" noValidate>
      {corrigir && <input type="hidden" name="corrigir" value={corrigir} />}
      <div>
        <label htmlFor="cpf" className="rotulo">CPF</label>
        <input
          id="cpf" name="cpf" inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" required
          defaultValue={estado.cpf} className="campo text-lg tracking-wide"
          onChange={(e) => (e.currentTarget.value = mascaraCpf(e.currentTarget.value))}
          aria-describedby={estado.erro ? "erro-entrar" : undefined}
        />
      </div>
      <div>
        <label htmlFor="nascimento" className="rotulo">Data de nascimento</label>
        <input
          id="nascimento" name="nascimento" inputMode="numeric" autoComplete="bday" placeholder="dd/mm/aaaa" required
          defaultValue={estado.nascimento} className="campo text-lg tracking-wide" aria-describedby="ajuda-nascimento"
          onChange={(e) => (e.currentTarget.value = mascaraData(e.currentTarget.value))}
        />
        <p id="ajuda-nascimento" className="ajuda">Dia, mês e ano. Digite só os números.</p>
      </div>
      {estado.erro && (
        <p id="erro-entrar" role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>
      )}
      <button type="submit" disabled={enviando} className="botao-primario w-full min-h-14 text-lg">
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
