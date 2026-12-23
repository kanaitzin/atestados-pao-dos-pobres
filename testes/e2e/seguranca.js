// Segurança: cabeçalhos, limite diário/por pessoa no login do aprendiz, limite por rede (IP).
const { chromium } = require('playwright');
const B = 'http://localhost:3100';
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };

function cpf(base) {
  const n = String(base).padStart(9, '0').split('').map(Number);
  const dv = (b, p) => { const r = (b.reduce((s, d, i) => s + d * (p - i), 0) * 10) % 11; return r === 10 ? 0 : r; };
  n.push(dv(n, 10)); n.push(dv(n, 11));
  return n.join('');
}

async function tentar(ctx, c, nasc) {
  const p = await ctx.newPage();
  await p.goto(B + '/entrar');
  await p.getByLabel('CPF').fill(c);
  await p.getByLabel('Data de nascimento').fill(nasc);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await Promise.race([p.locator('p[role=alert]').waitFor(), p.waitForURL('**/aprendiz/**')]);
  const r = p.url().includes('/aprendiz/') ? 'entrou' : await p.locator('p[role=alert]').innerText();
  await p.close();
  return r;
}

(async () => {
  // Cabeçalhos
  const h = (await fetch(B + '/')).headers;
  ok((h.get('content-security-policy') || '').includes("object-src 'none'"), 'CSP básica nas páginas');
  ok((h.get('strict-transport-security') || '').includes('max-age'), 'HSTS ligado');
  ok(h.get('x-frame-options') === 'SAMEORIGIN' && h.get('x-content-type-options') === 'nosniff', 'anti-iframe e nosniff');
  const ha = (await fetch(B + '/api/arquivos/00000000-0000-0000-0000-000000000000')).headers;
  ok(!ha.get('content-security-policy'), 'rota de arquivos sem CSP (visualizador de PDF continua funcionando)');

  const b = await chromium.launch();
  // Sem login, nenhuma página da equipe entrega dados, nem pelo pedido interno que o Next faz ao trocar de tela
  const eq = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await eq.goto(B + '/equipe/entrar');
  await eq.getByLabel('E-mail').fill('admin@exemplo.org');
  await eq.getByLabel('Senha').fill('atestados2026');
  await eq.getByRole('button', { name: 'Entrar', exact: true }).click();
  await eq.waitForURL('**/equipe/hoje');
  await eq.goto(B + '/equipe/triagem');
  const pedidos = new Map();
  eq.on('request', (r) => { const h = r.headers(); if (h.rsc && !h['next-router-prefetch'] && r.url().includes('/equipe/')) pedidos.set(new URL(r.url()).pathname, { url: r.url(), h }); });
  const menu = eq.locator('aside[aria-label="Menu da secretaria"] nav a');
  for (let i = (await menu.count()) - 1; i >= 0; i--) {
    const destino = await menu.nth(i).getAttribute('href');
    await menu.nth(i).click();
    await eq.waitForURL('**' + destino);
  }
  const vazam = [];
  for (const [caminho, { url, h }] of pedidos) {
    const internos = Object.fromEntries(Object.entries(h).filter(([k]) => /^(rsc|next-)/.test(k)));
    const r = await fetch(url, { headers: internos, redirect: 'manual' });
    const t = await r.text();
    if (/\d{3}\.\d{3}\.\d{3}-\d{2}|ATS-\d{4}-\d{6}/.test(t) || (r.status === 200 && !t.includes('NEXT_REDIRECT'))) vazam.push(caminho);
  }
  ok(pedidos.size >= 10 && vazam.length === 0, `sem login, as ${pedidos.size} telas da equipe não entregam nada${vazam.length ? ': VAZAM ' + vazam.join(', ') : ''}`);

  // Por pessoa: a 9ª tentativa errada é bloqueada, e a data CERTA também (não dá para continuar adivinhando)
  const c1 = await b.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.1' } });
  for (let i = 1; i <= 8; i++) await tentar(c1, '123.456.789-09', `2008-01-${String(i).padStart(2, '0')}`);
  ok((await tentar(c1, '123.456.789-09', '2008-02-01')).includes('Muitas tentativas'), 'nona tentativa errada no mesmo CPF bloqueada');
  ok((await tentar(c1, '123.456.789-09', '2008-05-10')).includes('Muitas tentativas'), 'durante o bloqueio nem a data certa entra');
  // Outra pessoa na mesma rede continua entrando
  const c2 = await b.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.1' } });
  ok((await tentar(c2, '012.345.678-90', '2009-03-15')) === 'entrou', 'colega na mesma rede entra normalmente');

  // Por rede: 60 erros (CPFs diferentes) bloqueiam o IP, outra rede não é afetada
  const c3 = await b.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.2' } });
  for (let i = 0; i < 60; i++) await tentar(c3, cpf(900000000 + i), '2008-01-01');
  ok((await tentar(c3, '012.345.678-90', '2009-03-15')).includes('Muitas tentativas'), 'rede com 60 erros em 15 min bloqueada');
  const c4 = await b.newContext({ extraHTTPHeaders: { 'x-forwarded-for': '10.0.0.3' } });
  ok((await tentar(c4, '012.345.678-90', '2009-03-15')) === 'entrou', 'outra rede não é afetada');

  await b.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
