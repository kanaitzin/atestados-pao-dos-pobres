/** Credenciais de teste exibidas nas telas de login quando DEMO_MODE=true. Dados fictícios. */
export const DEMO = {
  aprendiz: { cpf: "123.456.789-09", nascimento: "2008-05-10", nome: "Ana Demonstração Souza" },
  equipe: { email: "secretaria@exemplo.org", senha: "atestados2026" },
  admin: { email: "admin@exemplo.org" },
};

/**
 * Mostra as credenciais de teste só quando os dados fictícios existem de verdade:
 * banco local, ou Postgres semeado com SEMEAR_DEMO. Nunca na produção da Vercel,
 * mesmo que alguém esqueça DEMO_MODE ligado.
 */
export function mostrarDemo() {
  return process.env.DEMO_MODE === "true"
    && (!process.env.DATABASE_URL || process.env.SEMEAR_DEMO === "true")
    && process.env.VERCEL_ENV !== "production";
}
