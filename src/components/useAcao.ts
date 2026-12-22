"use client";
import { startTransition, useActionState } from "react";
import { mensagemDaAcao } from "./falhas";

/**
 * Igual a useActionState, com duas diferenças:
 *  - NÃO limpa o formulário depois da ação. (Com <form action={fn}>, o React 19 reseta os campos;
 *    se a ação devolver erro, a pessoa perderia tudo o que digitou.)
 *  - Se a internet cair ou o servidor falhar, o aviso aparece no próprio formulário (estado.erro),
 *    em vez de trocar a tela inteira pela página de erro.
 */
export function useAcao<S extends { erro?: string }>(acao: (estado: S, f: FormData) => Promise<S>, inicial: S) {
  const protegida = async (estado: S, f: FormData): Promise<S> => {
    try {
      return await acao(estado, f);
    } catch (e) {
      return { ...inicial, erro: mensagemDaAcao(e) };
    }
  };
  const [estado, disparar, pendente] = useActionState<S, FormData>(protegida as (s: Awaited<S>, f: FormData) => Promise<S>, inicial as Awaited<S>);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => disparar(dados));
  };
  return [estado, onSubmit, pendente] as const;
}
