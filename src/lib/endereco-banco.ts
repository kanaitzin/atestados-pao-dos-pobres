/**
 * O mesmo endereço do banco pela outra porta do pooler do Supabase: 5432 (Session) vira 6543 (Transaction).
 * Usado só pelo diagnóstico (/api/equipe/diagnostico). O site fica na 5432: no ar, a ligação pela 6543 trava.
 * O endereço fica como está com manterSessao ou BANCO_MODO_SESSAO=true.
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
