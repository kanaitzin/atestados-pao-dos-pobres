// Lembrete da correção: rotina diária, e-mail, histórico, e o link do e-mail que leva à correção certa.
const { chromium } = require('playwright');
const fs = require('fs');
const { B, emailsLog, ok, fim, quebrou } = require('./comum');

const rotina = async (segredo) => {
  const r = await fetch(B + '/api/cron/lembretes', { headers: segredo ? { authorization: `Bearer ${segredo}` } : {} });
  return { status: r.status, corpo: r.ok ? await r.json() : null };
};
const lembretes = () => fs.readFileSync(emailsLog(), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.assunto.startsWith('Lembrete'));

(async () => {
  ok((await rotina()).status === 401 && (await rotina('errado')).status === 401, 'rotina recusa quem não tem o segredo');
  const um = await rotina('cron-teste');
  ok(um.status === 200 && um.corpo.enviados > 0 && um.corpo.falhas === 0, `lembretes enviados: ${um.corpo?.enviados}`);
  ok((await rotina('cron-teste')).corpo.enviados === 0, 'chamada de novo no mesmo dia, ninguém recebe outra vez');
  const l = lembretes();
  ok(l.length === um.corpo.enviados && new Set(l.map((e) => e.assunto)).size === l.length, 'um e-mail por envio');
  ok(l.every((e) => /\/entrar\?corrigir=[0-9a-f-]{36}/.test(e.texto)) && !l.some((e) => /atestado|vacina|audi[êe]ncia|\d{2}\/\d{2}\/\d{4}/i.test(e.texto)), 'o e-mail leva à correção e não diz o tipo nem as datas do documento');

  const b = await chromium.launch();
  const erros = [];
  const s = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar', exact: true }).click();
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  await s.goto(B + '/equipe/aprendiz');
  const marcados = s.locator('tbody tr').filter({ has: s.locator('td:visible', { hasText: 'Lembrete enviado em' }) });
  ok(await marcados.count() === l.length, `a lista "Com o aprendiz" mostra os ${l.length} lembretes`);
  await marcados.filter({ hasNotText: 'Demonstração' }).first().locator('a').first().click();
  await s.waitForURL('**/equipe/envio/**');
  ok(await s.getByText('Lembrete da correção enviado por e-mail').isVisible(), 'o lembrete fica no histórico do envio');
  const deOutro = s.url().match(/envio\/([0-9a-f-]{36})/)[1];

  // O aprendiz de demonstração: a secretaria pede correção de um envio dele, e ele clica no botão do e-mail sem estar logado
  await s.goto(B + '/equipe/aprendiz?busca=Demonstra');
  let id = (await s.locator('tbody tr').filter({ has: s.locator('td:visible', { hasText: 'Correção pedida' }) }).first().locator('a').first().getAttribute('href').catch(() => null))?.match(/envio\/([0-9a-f-]{36})/)?.[1];
  ok(!!id, 'há uma correção pendente do aprendiz de demonstração');
  const cel = async () => { const p = await (await b.newContext({ viewport: { width: 375, height: 740 } })).newPage(); p.on('pageerror', (e) => erros.push(e.message)); return p; };
  const entrar = async (p, corrigir) => {
    await p.goto(`${B}/entrar?corrigir=${corrigir}`);
    await p.getByLabel('CPF').fill('123.456.789-09');
    await p.getByLabel('Data de nascimento').fill('10/05/2000');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.locator('p[role=alert]').waitFor(); // errou a data: o caminho para a correção não se perde
    await p.getByLabel('Data de nascimento').fill('10/05/2008');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.waitForURL('**/aprendiz**');
  };
  const p = await cel();
  await entrar(p, id);
  ok(await p.getByRole('heading', { name: /^Corrigir ATS-/ }).waitFor().then(() => true, () => false) && await p.getByText('O que a secretaria pediu').isVisible(), 'pelo link do e-mail, depois do login, abre a correção certa com o motivo');
  await p.goto(`${B}/entrar?corrigir=${id}`);
  ok(/aprendiz\/enviar\?corrigir=/.test(p.url()), 'com a sessão aberta, não pede para entrar de novo');
  const p2 = await cel();
  await entrar(p2, deOutro);
  await p2.getByRole('heading', { name: 'Meus envios' }).waitFor();
  ok(new URL(p2.url()).pathname === '/aprendiz', 'correção que não é dele, ou já feita, abre Meus envios em vez do formulário em branco');
  await p2.goto(`${B}/entrar?corrigir=https://exemplo.com`);
  ok(new URL(p2.url()).origin === B && await p2.getByLabel('CPF').isVisible(), 'endereço estranho no link é ignorado');

  ok(erros.length === 0, 'sem erros de JavaScript ' + erros.join(' | '));
  await b.close();
  fim();
})().catch(quebrou);
