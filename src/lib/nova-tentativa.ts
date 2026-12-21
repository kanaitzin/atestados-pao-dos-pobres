/**
 * Falhas ao conseguir uma conexão com o banco: vagas do pooler esgotadas por um instante ou banco acordando.
 * Nesses casos nada foi executado no banco, então dá para tentar de novo sem risco.
 */
export const SEM_CONEXAO = /max client|too many clients|remaining connection slots|connection slots are reserved|CONNECT_TIMEOUT|ECONNREFUSED|EAI_AGAIN|ENOTFOUND/i;

/**
 * Executa `fn` e, se falhar por falta de conexão antes de começar o trabalho, tenta de novo
 * (até 6 vezes, com pausas de cerca de 0,4 s, 0,8 s, 1,6 s, 3 s e 3 s: uns 9 s no total, o tempo de outra cópia devolver a vaga). `fn` chama `comecou()` quando o trabalho
 * já começou no banco: a partir daí, um erro nunca é repetido.
 */
export async function comNovaTentativa<T>(fn: (comecou: () => void) => Promise<T>, tentativas = 6, pausaMs = 400): Promise<T> {
  for (let tentativa = 1; ; tentativa++) {
    let executando = false;
    try {
      return await fn(() => { executando = true; });
    } catch (erro) {
      const e = erro as { code?: string; message?: string };
      if (executando || tentativa >= tentativas || !SEM_CONEXAO.test(`${e.code ?? ""} ${e.message ?? ""}`)) throw erro;
      console.warn(`[db] sem conexão (${e.code ?? e.message}), tentando de novo (${tentativa}/${tentativas - 1})`);
      await new Promise((r) => setTimeout(r, Math.min(pausaMs * 2 ** (tentativa - 1), pausaMs * 7.5) + Math.random() * (pausaMs / 2)));
    }
  }
}
