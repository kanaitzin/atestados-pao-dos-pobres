// Roda todos os testes de ponta a ponta contra o build de produção (rode "npm run build" antes).
//
//   npm run e2e                      banco embutido (PGlite) com dados fictícios
//   E2E_STORAGE=1 npm run e2e        idem, com o Storage do Supabase simulado
//   E2E_POSTGRES=postgres://... npm run e2e
//                                    Postgres de verdade, VAZIO e com as migrations aplicadas
//   E2E_DEMONSTRACAO=postgres://... npm run e2e
//                                    site de demonstração (DEMONSTRACAO=true, como na Vercel): Postgres VAZIO,
//                                    sem migrations; Storage simulado. Rode antes "DEMONSTRACAO=true npm run build"
//   E2E_PRIMEIRO_DIA=postgres://... npm run e2e
//                                    ensaio do primeiro dia: Postgres com migrations, dados-iniciais.sql
//                                    e a admin coordenacao@exemplo.org (só Google)
//
// Usa uma pasta de dados própria (testes/e2e/.saida/dados): o banco local de desenvolvimento não é tocado.
// O Google e o Storage são servidores falsos nesta máquina; nada sai para a internet.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, "..", "..");
const DADOS = path.join(AQUI, ".saida", "dados");
const PORTA = 3100;
const B = `http://localhost:${PORTA}`;

const primeiroDia = process.env.E2E_PRIMEIRO_DIA;
const demonstracao = process.env.E2E_DEMONSTRACAO;
const postgres = primeiroDia || demonstracao || process.env.E2E_POSTGRES;
const storage = process.env.E2E_STORAGE === "1" || Boolean(demonstracao);

fs.rmSync(DADOS, { recursive: true, force: true });
fs.mkdirSync(DADOS, { recursive: true });

const filhos = [];
function iniciar(cmd, args, env = {}, nome = cmd) {
  const f = spawn(cmd, args, { cwd: RAIZ, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const log = fs.createWriteStream(path.join(AQUI, ".saida", `${nome}.log`));
  f.stdout.pipe(log); f.stderr.pipe(log);
  filhos.push(f);
  return f;
}
// O "npx next start" abre o next-server como neto: encerra o grupo de processos inteiro
const encerrar = () => {
  for (const f of filhos) {
    try { process.kill(-f.pid, "SIGTERM"); } catch {}
  }
};
process.on("exit", encerrar);
process.on("SIGINT", () => process.exit(130));

async function esperar(url, opcoes = {}) {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(url, opcoes); if (r.status < 500) return r; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`não respondeu: ${url}`);
}

const env = {
  PASTA_DADOS: DADOS,
  APP_URL: B,
  CRON_SECRET: "cron-teste",
  RETENCAO_MESES: primeiroDia ? "" : "1",
  DEMO_MODE: primeiroDia ? "" : "true",
  GOOGLE_CLIENT_ID: "cliente-teste",
  GOOGLE_CLIENT_SECRET: "segredo-teste",
  GOOGLE_AUTH_URL: "http://localhost:3200/auth",
  GOOGLE_TOKEN_URL: "http://localhost:3200/token",
  GOOGLE_JWKS_URL: "http://localhost:3200/jwks",
  GOOGLE_ISSUER: "http://localhost:3200",
  GOOGLE_DOMINIO: "exemplo.org",
  ...(postgres ? { DATABASE_URL: postgres, SESSION_SECRET: randomBytes(32).toString("hex"), SEMEAR_DEMO: primeiroDia ? "" : "true" } : {}),
  ...(demonstracao ? { DEMONSTRACAO: "true", VERCEL_ENV: "production", SEMEAR_DEMO: "" } : {}),
  ...(storage ? { SUPABASE_URL: "http://localhost:3300", SUPABASE_SERVICE_ROLE_KEY: "chave-servico-teste" } : {}),
};

// Uma porta ocupada faria os testes rodarem contra outro servidor (um build antigo, por exemplo)
const portas = [PORTA, 3200, ...(storage ? [3300] : [])];
for (const p of portas) {
  const ocupada = await fetch(`http://localhost:${p}/`).then(() => true, () => false);
  if (ocupada) {
    console.error(`A porta ${p} já está em uso. Feche o programa que está nela e rode de novo.`);
    process.exit(1);
  }
}

await new Promise((r) => iniciar("node", [path.join(AQUI, "gerar-arquivos.js")], {}, "gerar-arquivos").on("exit", r));
iniciar("node", [path.join(AQUI, "google-falso.mjs")], {}, "google-falso");
if (storage) iniciar("node", [path.join(AQUI, "storage-falso.mjs")], {}, "storage-falso");
iniciar("npx", ["next", "start", "-p", String(PORTA)], env, "app").on("exit", (codigo) => {
  console.error(`O servidor parou (código ${codigo}). Veja testes/e2e/.saida/app.log`);
  process.exit(1);
});
await esperar(B + "/");
// Primeira chamada cria o banco e os dados fictícios (uma vez só, antes dos testes em paralelo do navegador)
await esperar(B + "/api/cron/limpeza", { headers: { authorization: "Bearer cron-teste" } });

const roteiros = primeiroDia
  ? ["primeiro-dia.js"]
  : [...(demonstracao ? ["demonstracao.js"] : []), "fluxo.js", "hoje.js", "lembrete.js", "novos.js", "equipe.js", "relatorio.js", "declaracao.js", "pedidos.js", "assinatura.js", "aluno-novo.js", "turma.js", "erros.js", "limite.js", "acessibilidade.js", "temas.js", "seguranca.js"];
const resultado = [];
for (const r of roteiros) {
  console.log(`\n===== ${r}`);
  const codigo = await new Promise((res) => {
    // Sem um idioma UTF-8, o Chromium troca nomes com acento ("Clínica") por "download"
    const f = spawn("node", [path.join(AQUI, r)], { cwd: AQUI, env: { ...process.env, LANG: process.env.LANG || "C.UTF-8", PASTA_DADOS: DADOS, CPF1: "01234567890", ...(storage ? { SUPABASE_URL: env.SUPABASE_URL } : {}) }, stdio: "inherit" });
    f.on("exit", res);
  });
  resultado.push([r, codigo]);
}
console.log("\n===== Resumo");
for (const [r, c] of resultado) console.log(`${c === 0 ? "ok    " : "FALHOU"} ${r}`);
process.exit(resultado.every(([, c]) => c === 0) ? 0 : 1);
