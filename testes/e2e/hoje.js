// Tela Hoje: a primeira depois de entrar. Os números batem com o menu e as listas, e cada linha leva ao lugar certo.
const { chromium, devices } = require('playwright');
const { B, tela, ok, fim, quebrou } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const entrar = async (email, opcoes) => {
    const p = await (await b.newContext({ ...opcoes, locale: 'pt-BR' })).newPage();
    p.on('pageerror', (e) => erros.push(e.message));
    await p.goto(B + '/equipe/entrar');
    await p.getByLabel('E-mail').fill(email);
    await p.getByLabel('Senha').fill('atestados2026');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.waitForURL('**/equipe/hoje');
    return p;
  };
  const s = await entrar('secretaria@exemplo.org', { viewport: { width: 1366, height: 768 } });
  ok(await s.getByRole('heading', { name: 'Hoje', exact: true }).isVisible(), 'depois de entrar, a secretaria cai em Hoje');
  const quadro = (nome) => s.locator('main section').filter({ has: s.getByRole('heading', { name: nome, exact: true }) });
  const numero = async (nome) => Number(await quadro(nome).locator('p.font-titulo').innerText());
  const noMenu = async (nome) => Number((await s.locator('aside nav a').filter({ hasText: nome }).innerText()).match(/\d+/)[0]);
  ok((await numero('Conferir documentos')) === (await noMenu('Triagem')) && (await numero('Mandar às empresas')) === (await noMenu('Aceitos')), 'os números são os mesmos do menu');
  ok(!(await quadro('Assinar declarações').count()), 'quem não assina não vê o quadro de assinaturas');
  const dias = (await quadro('Mandar às empresas').locator('li').allInnerTexts()).map((t) => Number(t.match(/há (\d+)/)?.[1] ?? 0));
  ok(dias.length > 0 && dias.length <= 3 && dias.every((d, i) => !i || dias[i - 1] >= d), `os mais antigos primeiro (${dias.join(', ')} dias)`);
  await s.screenshot({ path: tela('hoje'), fullPage: true });

  // Menu: tudo numa linha só, e cabe na tela do notebook sem rolar
  for (const altura of [768, 720]) {
    await s.setViewportSize({ width: 1366, height: altura });
    const sobra = await s.locator('aside nav').evaluate((n) => n.scrollHeight - n.clientHeight);
    ok(sobra <= 0, `menu inteiro na tela de ${altura} px de altura (sobra ${sobra})`);
  }
  await s.goto(B + '/equipe/aprendiz');
  const alturas = await s.locator('aside nav a').evaluateAll((l) => [...new Set(l.map((a) => a.offsetHeight))]);
  ok(alturas.length === 1, `"Com o aprendiz" aberto não quebra em duas linhas (${alturas.join(', ')} px)`);
  await s.goto(B + '/equipe/hoje');

  const primeiro = quadro('Conferir documentos').locator('li a').first();
  const nome = await primeiro.innerText();
  await primeiro.click();
  await s.waitForURL('**/equipe/envio/**');
  ok((await s.locator('main').innerText()).includes(nome), 'o nome abre o documento da pessoa');
  await s.goto(B + '/equipe');
  ok(/\/equipe\/hoje$/.test(s.url()), 'o endereço /equipe abre Hoje');
  await s.getByRole('link', { name: 'Abrir a Triagem' }).click();
  await s.waitForURL('**/equipe/triagem');
  ok(true, 'o botão abre a lista');

  const adm = await entrar('admin@exemplo.org', devices['iPhone 14']);
  ok(await adm.getByRole('heading', { name: 'Assinar declarações' }).isVisible(), 'quem assina vê o quadro de assinaturas');
  ok(await adm.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no celular, não rola para o lado');
  await adm.screenshot({ path: tela('hoje-celular'), fullPage: true });
  const fora = await (await b.newContext()).newPage();
  await fora.goto(B + '/equipe/hoje');
  ok(/\/equipe\/entrar/.test(fora.url()), 'sem login, não abre');
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
