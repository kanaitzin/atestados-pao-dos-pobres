import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

/** A aba ficou aberta enquanto o site era atualizado: os pedaços antigos da página não existem mais no servidor. */
export const siteAtualizado = (e: unknown) =>
  unstable_isUnrecognizedActionError(e) ||
  /ChunkLoadError|Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Failed to find Server Action/i.test(`${(e as Error)?.name} ${(e as Error)?.message}`);

/**
 * O que dizer quando uma ação (entrar, aceitar, salvar) não chegou ao servidor ou voltou com falha.
 * Os redirecionamentos do Next também chegam como exceção: esses seguem adiante.
 */
export function mensagemDaAcao(e: unknown): string {
  unstable_rethrow(e);
  console.error(e);
  if (siteAtualizado(e)) return "O sistema foi atualizado enquanto esta tela estava aberta. Copie o que você escreveu, recarregue a página e tente de novo.";
  if (!navigator.onLine || e instanceof TypeError) return "Sem conexão. Confira a internet e tente de novo. O que você preencheu continua aqui.";
  return "Não foi possível concluir agora. Espere alguns segundos e tente de novo. O que você preencheu continua aqui.";
}
