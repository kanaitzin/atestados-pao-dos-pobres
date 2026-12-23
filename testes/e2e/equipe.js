// Rodada 3: equipe (admin), Google (servidor falso), auditoria, retenção, tentativas.
const { chromium } = require('playwright');
const B = 'http://localhost:3100';
const G = 'http://localhost:3200';
const { tela, dias } = require('./comum');
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };
const proximoGoogle = (dados) => fetch(G + '/proximo', { method: 'POST', body: JSON.stringify(dados) });

async function entrarSenha(ctx, email, senha = 'atestados2026') {
  const p = await ctx.newPage();
  await p.goto(B + '/equipe/entrar');
  await p.getByLabel('E-mail').fill(email);
  await p.getByLabel('Senha').fill(senha);
  await p.getByRole('button', { name: 'Entrar' }).click();
  return p;
}

(async () => {
  const b = await chromium.launch();
  const erros = [];

  // ===== Secretaria comum não vê as áreas de admin
  const cs = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const s = await entrarSenha(cs, 'secretaria@exemplo.org');
  s.on('pageerror', (e) => erros.push(e.message));
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  await s.goto(B + '/equipe/cadastros/aprendizes');
  ok((await s.getByRole('link', { name: 'Equipe', exact: true }).count()) === 0, 'secretaria não vê a aba Equipe');
  await s.goto(B + '/equipe/cadastros/equipe');
  ok(s.url().includes('/cadastros/aprendizes') && (await s.locator('p[role=alert]').innerText()).includes('Só administradoras'), 'secretaria barrada na área de equipe');
  await s.goto(B + '/equipe/cadastros/retencao');
  ok(s.url().includes('/cadastros/aprendizes'), 'secretaria barrada na retenção');

  // ===== Admin cadastra uma pessoa só-Google
  const ca = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const a = await entrarSenha(ca, 'admin@exemplo.org');
  a.on('pageerror', (e) => erros.push(e.message));
  await a.waitForURL('**/equipe/hoje');
  await a.goto(B + '/equipe/triagem');
  await a.goto(B + '/equipe/cadastros/equipe');
  ok(await a.getByRole('link', { name: 'Auditoria' }).isVisible(), 'admin vê as abas Equipe, Auditoria e Retenção');
  await a.getByRole('link', { name: 'Adicionar pessoa' }).click();
  await a.getByLabel('Nome').fill('Lidiane Teste');
  await a.getByLabel(/E-mail/).fill('Lidiane.Teste@exemplo.org');
  await a.getByRole('button', { name: 'Adicionar à equipe' }).click();
  await a.getByText('Lidiane Teste agora faz parte da equipe.').waitFor();
  const linha = await a.locator('tr', { hasText: 'Lidiane Teste' }).innerText();
  ok(linha.includes('lidiane.teste@exemplo.org') && linha.includes('Google') && !linha.includes('senha') && linha.includes('nunca'), 'pessoa nova: e-mail minúsculo, entra só pelo Google, nunca acessou');
  await a.screenshot({ path: tela('equipe', '9-equipe.png') });

  // admin não consegue se rebaixar
  await a.getByRole('link', { name: 'Administradora (demonstração)' }).click();
  ok(await a.getByLabel(/Secretaria/).isDisabled(), 'admin não pode tirar o próprio papel (campo travado)');
  await a.getByLabel('Nome').fill('Administradora (demonstração)');
  await a.getByRole('button', { name: 'Salvar' }).click();
  await a.getByText(/foi atualizado/).waitFor();
  ok(true, 'admin salva o próprio cadastro sem perder o acesso');

  // ===== Login com Google
  const cg = await b.newContext();
  const g = await cg.newPage();
  g.on('pageerror', (e) => erros.push(e.message));
  await proximoGoogle({ email: 'lidiane.teste@exemplo.org', hd: 'exemplo.org', verificado: true });
  await g.goto(B + '/equipe/entrar');
  await g.getByRole('link', { name: 'Entrar com Google' }).click();
  await g.waitForURL('**/equipe/hoje');
  await g.goto(B + '/equipe/triagem');
  ok((await g.locator('aside[aria-label="Menu da secretaria"]').innerText()).includes('Lidiane Teste'), 'entrou com Google como Lidiane');
  // só-Google tentando senha: mensagem genérica (não revela que o e-mail é da equipe)
  const gs = await entrarSenha(await b.newContext(), 'lidiane.teste@exemplo.org', 'qualquercoisa');
  const msg = await gs.locator('p[role=alert]').innerText();
  const gs2 = await entrarSenha(await b.newContext(), 'ninguem@exemplo.org', 'qualquercoisa');
  ok(msg === (await gs2.locator('p[role=alert]').innerText()) && msg.includes('Entrar com Google'), 'conta só-Google e e-mail inexistente recebem a mesma mensagem');

  const casos = [
    [{ email: 'naocadastrado@exemplo.org', hd: 'exemplo.org', verificado: true }, 'não está na equipe', 'conta Google fora da equipe recusada'],
    [{ email: 'admin@gmail.com', verificado: true }, 'institucional da Fundação', 'Gmail pessoal recusado (domínio)'],
    [{ email: 'admin@exemplo.org', hd: 'exemplo.org', verificado: false }, 'não confirmou', 'e-mail não verificado recusado'],
    [{ email: 'admin@exemplo.org', hd: 'exemplo.org', verificado: true, estadoFalso: 'forjado' }, 'outra aba', 'state forjado recusado'],
    [{ email: 'admin@exemplo.org', hd: 'exemplo.org', verificado: true, cancelar: true }, 'cancelado', 'cancelamento no Google tratado'],
  ];
  for (const [dados, trecho, nome] of casos) {
    const c = await b.newContext();
    const p = await c.newPage();
    await proximoGoogle(dados);
    await p.goto(B + '/equipe/entrar');
    await p.getByRole('link', { name: 'Entrar com Google' }).click();
    await p.waitForURL('**/equipe/entrar?erro=**');
    ok((await p.locator('p[role=alert]').innerText()).includes(trecho), nome);
    await c.close();
  }
  // callback chamado direto, sem passar pelo início (sem cookie)
  const r = await fetch(B + '/api/auth/google/callback?code=x&state=y', { redirect: 'manual' });
  ok(r.status === 303 && r.headers.get('location').includes('erro=estado'), 'callback sem cookie de início recusado');

  // pessoa desativada não entra mais pelo Google
  await a.goto(B + '/equipe/cadastros/equipe');
  await a.getByRole('link', { name: 'Lidiane Teste' }).click();
  await a.getByLabel('Tem acesso à área da secretaria').uncheck();
  await a.getByRole('button', { name: 'Salvar' }).click();
  await a.getByText(/foi atualizado/).waitFor();
  await g.goto(B + '/equipe/triagem');
  ok(g.url().includes('/equipe/entrar'), 'sessão de quem foi desativada deixa de valer');
  await proximoGoogle({ email: 'lidiane.teste@exemplo.org', hd: 'exemplo.org', verificado: true });
  await g.goto(B + '/equipe/entrar');
  await g.getByRole('link', { name: 'Entrar com Google' }).click();
  await g.waitForURL('**/equipe/entrar?erro=**');
  ok((await g.locator('p[role=alert]').innerText()).includes('não está na equipe'), 'desativada não entra pelo Google');

  // ===== Auditoria
  await a.goto(B + '/equipe/cadastros/auditoria');
  const aud = await a.locator('ol').innerText();
  ok(aud.includes('Importação') && aud.includes('importar.xlsx'), 'auditoria mostra a importação de planilha');
  ok(/Lidiane Teste[\s\S]*Ativo:\s*sim\s*→\s*não/.test(aud), 'auditoria mostra a desativação com antes → depois');
  ok(!aud.includes('$2'), 'auditoria nunca mostra hash de senha');
  await a.getByLabel('Mostrar').selectOption('aprendiz');
  await a.getByRole('button', { name: 'Filtrar' }).click();
  await a.waitForURL('**entidade=aprendiz');
  ok((await a.locator('ol').innerText()).includes('Carlos Novo Cadastro'), 'filtro por aprendizes');
  await a.screenshot({ path: tela('auditoria', '10-auditoria.png') });
  await a.goto(B + '/equipe/cadastros/aprendizes?busca=Ana Demonstra');
  await a.locator('tbody a').first().click();
  await a.getByText(/Alterações no cadastro \(\d+\)/).waitFor();
  ok(/E-mail:[\s\S]*ana\.nova@exemplo\.com/.test(await a.locator('details', { hasText: 'Alterações no cadastro' }).textContent()), 'cadastro da aprendiz mostra a troca de e-mail pela importação');

  // ===== Retenção (RETENCAO_MESES=1 neste servidor de teste)
  await a.goto(B + '/equipe/cadastros/retencao');
  const antes = Number((await a.locator('dd').first().innerText()).replace(/\D/g, ''));
  ok(antes > 0, `prévia do expurgo: ${antes} envio(s)`);
  await a.screenshot({ path: tela('retencao', '11-retencao.png') });
  await a.getByLabel(/não dá para desfazer/).check();
  await a.getByRole('button', { name: 'Expurgar agora' }).click();
  await a.getByText(/envios? expurgados?/).waitFor();
  ok((await a.getByText(new RegExp(`^${antes} envios? expurgados?,`)).count()) === 1, 'expurgo apagou exatamente o que a prévia mostrou');
  ok(await a.getByText('Nada para expurgar agora.').isVisible(), 'depois do expurgo não sobra nada elegível');
  await a.goto(B + `/equipe/arquivo?de=${dias(-400)}&ate=${dias(-40)}`);
  await a.locator('tbody a').first().click();
  await a.waitForURL('**/equipe/envio/**');
  ok(await a.getByText('Arquivo apagado pela política de retenção').isVisible(), 'envio expurgado: aviso no lugar do arquivo');
  ok((await a.locator('aside').last().innerText()).includes('ATS-'), 'envio expurgado mantém protocolo e dados mínimos');
  await a.goto(B + '/equipe/cadastros/auditoria?entidade=expurgo');
  ok((await a.locator('ol').innerText()).includes('expurgou'), 'expurgo registrado na auditoria');
  // Datas que não existem no endereço não derrubam a tela
  const rd = await a.goto(B + '/equipe/arquivo?de=2026-02-31&ate=2026-13-01');
  ok(rd.status() === 200, `filtro com data impossível abre a lista normalmente (${rd.status()})`);
  const cron = await fetch(B + '/api/cron/limpeza');
  ok(cron.status === 401, 'cron sem segredo recusado');

  // ===== Tentativas de login (persistentes no banco)
  const ct = await b.newContext();
  let ultima = '';
  for (let i = 0; i < 9; i++) {
    const p = await entrarSenha(ct, 'alvo@exemplo.org', 'errada' + i);
    ultima = await p.locator('p[role=alert]').innerText();
    await p.close();
  }
  ok(ultima.includes('Muitas tentativas'), 'nona tentativa errada bloqueada');

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await b.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
