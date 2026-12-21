/**
 * O Supabase oferece o mesmo pooler em duas portas: 5432 (Session pooler) e 6543 (Transaction pooler).
 * No plano gratuito, o Session pooler tem 15 vagas, e com várias pessoas usando o site ao mesmo tempo elas
 * acabavam ("max clients reached in session mode"). O Transaction pooler divide as conexões do banco entre
 * muitos clientes. O sistema não usa nada que exija o modo sessão, então troca a porta sozinho.
 * Para manter o modo sessão: BANCO_MODO_SESSAO=true.
 */
export function enderecoDoBanco(url: string, manterSessao = process.env.BANCO_MODO_SESSAO === "true"): string {
  if (manterSessao) return url;
  // Só a parte "@host:5432", sem remontar o endereço: a senha fica exatamente como foi escrita.
  return url.replace(/(@[a-z0-9.-]+\.pooler\.supabase\.com):5432(?=[/?]|$)/i, "$1:6543");
}

/** Pooler em modo transação: no Supabase, é o endereço com a porta 6543. Nele não há comandos preparados. */
export function modoTransacao(url: string): boolean {
  return /@[^/?]+:6543(?=[/?]|$)/.test(url);
}
