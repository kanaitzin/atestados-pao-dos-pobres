"use client";
import { useRef } from "react";
import { useAcao } from "./useAcao";

/**
 * Formulário curto dos cadastros (empresa, curso, tipo). A ação redireciona com o aviso de sucesso;
 * se não der para salvar, o motivo aparece aqui e o que foi digitado continua no lugar.
 */
export function FormAcao({ acao, novo, className, children }: {
  acao: (f: FormData) => Promise<void>;
  /** Formulário de cadastrar: volta vazio depois de salvar. */
  novo?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(async (_, f) => {
    try {
      await acao(f);
    } catch (e) {
      if (novo && String((e as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) form.current?.reset();
      throw e;
    }
    return {};
  }, {});
  return (
    <form ref={form} action={acao} onSubmit={aoEnviar} aria-busy={enviando} className={className}>
      <fieldset disabled={enviando} className="contents">{children}</fieldset>
      {estado.erro && !enviando && <p role="alert" className="basis-full rounded-xl bg-erro-fundo px-4 py-3 text-sm text-erro">{estado.erro}</p>}
    </form>
  );
}
