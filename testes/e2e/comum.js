// Apoio comum aos roteiros de ponta a ponta.
const path = require('path');
const fs = require('fs');

const B = process.env.BASE_URL || 'http://localhost:3100';
const RAIZ = path.join(__dirname, '..', '..');
const SAIDA = path.join(__dirname, '.saida');
fs.mkdirSync(SAIDA, { recursive: true });

/** Arquivo de teste (fictício). Os grandes são gerados por gerar-arquivos.js em .saida/. */
const arq = (nome) => [path.join(__dirname, 'arquivos', nome), path.join(SAIDA, nome)].find((p) => fs.existsSync(p)) ?? path.join(SAIDA, nome);
/** Captura de tela: vai para .saida/, ou para docs/telas/ com ATUALIZAR_TELAS=1 quando tem nome de documentação. */
const tela = (nome, doc) => (process.env.ATUALIZAR_TELAS && doc ? path.join(RAIZ, 'docs', 'telas', doc) : path.join(SAIDA, nome + '.png'));
/** Data ISO relativa a hoje, no fuso de Porto Alegre (dias negativos = passado). */
function dias(n) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const d = new Date(hoje + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const emailsLog = () => path.join(process.env.PASTA_DADOS || path.join(RAIZ, '.data'), 'emails.log');

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK    ' : 'FALHOU') + ' ' + msg); if (!cond) falhas++; };
function fim() {
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
}
const quebrou = (e) => { console.error('ERRO', e); process.exit(1); };

module.exports = { B, RAIZ, SAIDA, arq, tela, dias, emailsLog, ok, fim, quebrou };
