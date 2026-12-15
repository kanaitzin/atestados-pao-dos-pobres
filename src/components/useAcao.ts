"use client";
import { startTransition, useActionState } from "react";

/**
 * Igual a useActionState, mas NÃO limpa o formulário depois da ação.
 * (Com <form action={fn}>, o React 19 reseta os campos; se a ação devolver erro,
 * a pessoa perderia tudo o que digitou.)
 */
export function useAcao<S>(acao: (estado: S, f: FormData) => Promise<S>, inicial: S) {
  const [estado, disparar, pendente] = useActionState<S, FormData>(acao as (s: Awaited<S>, f: FormData) => Promise<S>, inicial as Awaited<S>);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => disparar(dados));
  };
  return [estado, onSubmit, pendente] as const;
}
