"use client";
import { useAcao } from "@/components/useAcao";

import { entrarEquipe } from "./actions";

export function FormEquipe() {
  const [estado, aoEnviar, enviando] = useAcao(entrarEquipe, {});
  return (
    <form onSubmit={aoEnviar} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="rotulo">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="campo" />
      </div>
      <div>
        <label htmlFor="senha" className="rotulo">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
      </div>
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
      <button disabled={enviando} className="botao-primario w-full">{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
