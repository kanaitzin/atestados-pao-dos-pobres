// Quando algo dá errado, a tela explica e nada some: sem internet, internet lenta, servidor falhando, site atualizado, endereço errado.
const { chromium } = require('playwright');
const { B, ok, fim, quebrou } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const c0 = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p0 = await c0.newPage();
  await p0.goto(B + '/equipe/entrar');
  await p0.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await p0.getByLabel('Senha').fill('atestados2026');
  await p0.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p0.waitForURL('**/equipe/hoje');
  await p0.goto(B + '/equipe/triagem');
  const estado = await c0.storageState();
  const abrir = async (caminho, comLogin = true) => {
    const c = await b.newContext({ viewport: { width: 1366, height: 768 }, storageState: comLogin ? estado : undefined });
    const p = await c.newPage();
    await p.goto(B + caminho);
    await p.waitForLoadState('networkidle');
    return [c, p];
  };
  const aparece = (l) => l.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  const h1 = (p) => p.locator('h1').first().innerText();

  const casos = [
    async () => {
      const [c, p] = await abrir('/equipe/triagem');
      await c.setOffline(true);
      await p.getByRole('link', { name: 'Aprendizes' }).click();
      ok(await aparece(p.getByText('Sem internet: a outra tela não abre agora')) && (await h1(p)) === 'Triagem', 'sem internet, clicar no menu avisa e a tela continua');
      await c.setOffline(false);
      await p.getByText('Sem internet').waitFor({ state: 'detached' });
      await p.getByRole('link', { name: 'Aprendizes' }).click();
      await p.waitForURL('**/cadastros/aprendizes');
      ok((await h1(p)) === 'Aprendizes', 'a internet voltou: o aviso some e o menu funciona');
    },
    async () => {
      const [c, p] = await abrir('/equipe/cadastros/empresas');
      await c.setOffline(true);
      await p.getByLabel('Nova empresa parceira').fill('Oficina Modelo');
      await p.getByRole('button', { name: 'Adicionar' }).click();
      ok(await aparece(p.getByRole('alert').filter({ hasText: 'Sem conexão' })) && (await p.getByLabel('Nova empresa parceira').inputValue()) === 'Oficina Modelo', 'sem internet, o cadastro avisa e guarda o que foi digitado');
      await c.setOffline(false);
      await p.getByRole('button', { name: 'Adicionar' }).click();
      ok(await aparece(p.getByText('“Oficina Modelo” cadastrado.')) && (await p.getByLabel('Nova empresa parceira').inputValue()) === '', 'na segunda tentativa salva, e o campo fica vazio');
    },
    async () => {
      const [c, p] = await abrir('/equipe/triagem');
      await p.locator('tbody a').first().click();
      await p.waitForURL('**/envio/**');
      await c.route('**/equipe/envio/**', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 500, body: 'x' }) : r.continue()));
      const nome = await h1(p);
      await p.getByRole('button', { name: 'Pedir correção' }).click();
      await p.getByLabel('O que o aprendiz precisa corrigir?').fill('Falta a segunda folha.');
      await p.getByRole('button', { name: 'Pedir correção' }).click();
      ok(await aparece(p.getByRole('alert').filter({ hasText: 'Não foi possível concluir agora' })) && (await h1(p)) === nome && (await p.getByLabel('O que o aprendiz precisa corrigir?').inputValue()) === 'Falta a segunda folha.', 'servidor falha na decisão: avisa ali mesmo e o motivo continua escrito');
    },
    async () => {
      const [c, p] = await abrir('/entrar', false);
      await c.setOffline(true);
      await p.getByLabel('CPF').fill('123.456.789-09');
      await p.getByLabel('Data de nascimento').fill('2008-05-10');
      await p.getByRole('button', { name: 'Entrar' }).click();
      ok(await aparece(p.getByRole('alert').filter({ hasText: 'Sem conexão' })) && (await p.getByLabel('CPF').inputValue()).startsWith('123'), 'aprendiz sem internet: aviso no formulário e CPF preenchido');
    },
    async () => {
      const [c, p] = await abrir('/equipe/triagem');
      await c.route('**/*_rsc=*', async (r) => { await new Promise((z) => setTimeout(z, 2500)); await r.continue().catch(() => {}); });
      await p.getByRole('link', { name: 'Turmas' }).click();
      ok(await aparece(p.getByText('Carregando…')), 'internet lenta: aparece "Carregando…" depois do clique');
      await p.waitForURL('**/cadastros/turmas');
      ok(await p.getByText('Carregando…').waitFor({ state: 'detached', timeout: 8000 }).then(() => true, () => false), 'o "Carregando…" some quando a tela chega');
    },
    async () => {
      const [c, p] = await abrir('/equipe/triagem');
      let faltando = true;
      await c.route('**/_next/static/chunks/**', (r) => (faltando ? r.fulfill({ status: 404, body: '' }) : r.continue()));
      p.on('framenavigated', () => { faltando = false; }); // a página recarregada já recebe os arquivos novos
      await p.getByRole('link', { name: 'Importar planilha' }).click();
      ok(await aparece(p.getByRole('heading', { name: 'Importar planilha', exact: true })), 'site atualizado com a aba aberta: a tela abre assim mesmo');
    },
    async () => {
      const [, p] = await abrir('/equipe/triagem');
      const menu = p.getByRole('navigation', { name: 'Principal' });
      let certos = 0;
      const errados = ['/equipe/nada', '/equipe/cadastros/nada', '/equipe/envio/abc', '/equipe/cadastros/aprendizes/abc'];
      for (const u of errados) { const r = await p.goto(B + u); certos += Number(r.status() === 404 && (await h1(p)) === 'Página não encontrada' && await menu.isVisible()); }
      ok(certos === errados.length, `endereço errado na equipe: "não encontrada", com o menu (${certos} de ${errados.length})`);
      const estranhos = ['/equipe/triagem?busca=%00%27%25', '/equipe/triagem?de=abc&ate=2026-99-99&turma=x', '/equipe/cadastros/aprendizes?busca=a&busca=b&turma=x&turma=y', '/equipe/relatorio?mes=1&mes=2&empresa=x', '/equipe/triagem?busca=' + 'a'.repeat(3000)];
      const status = [];
      for (const u of estranhos) status.push((await p.goto(B + u)).status());
      ok(status.every((s) => s === 200), `filtros malucos no endereço não derrubam a tela (${status.join(', ')})`);
    },
  ];
  await Promise.all(casos.map((f) => f().catch((e) => ok(false, 'não terminou: ' + e.message.split('\n')[0]))));
  await b.close();
  fim();
})().catch(quebrou);
