// Relatório mensal por empresa: contas da tela, downloads, separação entre empresas e pedidos inválidos.
const { chromium } = require('playwright');
const fs = require('fs');
const JSZip = require('jszip');
const { B, dias, ok, tela, fim, quebrou } = require('./comum');

const mesPassado = (() => { const [a, m] = dias(0).split('-').map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`; })();
const daPlanilha = async (bytes) => (await JSZip.loadAsync(bytes)).file('xl/worksheets/sheet1.xml').async('string');

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(B + '/equipe/entrar');
  await p.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await p.getByLabel('Senha').fill('atestados2026');
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.waitForURL('**/equipe/hoje');
  await p.goto(B + '/equipe/triagem');

  await p.getByRole('link', { name: 'Relatório mensal' }).click();
  await p.waitForURL('**/equipe/relatorio');
  await p.getByRole('link', { name: 'Mês passado' }).click();
  await p.waitForURL(`**mes=${mesPassado}**`);
  await p.locator(`a[aria-current="true"]:has-text("Mês passado")`).waitFor();
  const numeros = (linha) => linha.locator('td:visible').evaluateAll((t) => t.map((x) => x.innerText.trim()).filter((x) => /^\d+$/.test(x)).map(Number));
  const empresas = [];
  for (const l of await p.locator('tbody tr').all()) empresas.push({ nome: (await l.locator('a').first().innerText()).trim(), href: await l.locator('a').first().getAttribute('href'), n: await numeros(l) });
  const total = await numeros(p.locator('tfoot tr'));
  ok(empresas.length >= 2 && total.every((t, i) => t === empresas.reduce((s, e) => s + e.n[i], 0)), `${empresas.length} empresas, e a soma das linhas é o total (${total.join(', ')})`);
  await p.screenshot({ path: tela('relatorio-mensal', '13-relatorio-mensal.png') });

  // Nomes de cada empresa, como a tela mostra
  for (const e of empresas) {
    await p.goto(B + e.href);
    await p.getByRole('heading', { level: 2 }).filter({ hasText: e.nome }).waitFor();
    e.aprendizes = (await p.locator('tbody tr td:first-child > a').allInnerTexts()).map((t) => t.trim());
    e.pe = await numeros(p.locator('tfoot tr'));
  }
  ok(empresas.every((e) => e.aprendizes.length === e.n[0] && e.pe[0] === e.n[2]), 'a página de cada empresa bate com a linha dela (aprendizes e dias)');
  await p.getByRole('link', { name: 'Voltar para todas as empresas' }).click();
  await p.waitForURL((u) => !u.search.includes('empresa='));

  // Um arquivo por empresa
  await p.getByRole('button', { name: 'Baixar relatório' }).click();
  const [zipado] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Um arquivo por empresa em Excel' }).click()]);
  ok(/^Atestados - Relatório mensal - Um arquivo por empresa - .+ de \d{4}\.zip$/.test(zipado.suggestedFilename()), `ZIP: ${zipado.suggestedFilename()}`);
  const zip = await JSZip.loadAsync(fs.readFileSync(await zipado.path()));
  const arquivos = Object.keys(zip.files);
  let misturas = 0, faltam = 0;
  for (const e of empresas) {
    const nome = arquivos.find((a) => a.includes(` - ${e.nome} - `));
    const texto = nome ? await daPlanilha(await zip.file(nome).async('uint8array')) : '';
    faltam += e.aprendizes.filter((a) => !texto.includes(`>${a}<`)).length;
    const deOutras = empresas.filter((o) => o !== e).flatMap((o) => o.aprendizes).filter((a) => !e.aprendizes.includes(a));
    misturas += deOutras.filter((a) => texto.includes(`>${a}<`)).length;
  }
  ok(arquivos.length === empresas.length && faltam === 0, 'o ZIP tem um arquivo por empresa, com todos os aprendizes dela');
  ok(misturas === 0, 'nenhum arquivo traz aprendiz de outra empresa');

  // Resumo e atalho da linha
  await p.getByRole('button', { name: 'Baixar relatório' }).click();
  const [resumo] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Resumo de todas as empresas em Excel' }).click()]);
  const textoResumo = await daPlanilha(fs.readFileSync(await resumo.path()));
  ok(empresas.every((e) => textoResumo.includes(`>${e.nome}<`)) && !empresas.some((e) => e.aprendizes.some((a) => textoResumo.includes(`>${a}<`))), 'o resumo tem todas as empresas e nenhum nome de aprendiz');
  const [pdf] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: `PDF de ${empresas[0].nome}` }).click()]);
  ok(pdf.suggestedFilename().includes(empresas[0].nome) && fs.readFileSync(await pdf.path()).subarray(0, 4).toString() === '%PDF', `atalho da linha: ${pdf.suggestedFilename()}`);

  // Falha do servidor vira mensagem na tela
  await p.route('**/api/equipe/relatorio**', (r) => r.abort());
  await p.getByRole('button', { name: `Excel de ${empresas[0].nome}` }).click();
  ok(await p.getByText('Sem conexão. Confira a internet').first().waitFor().then(() => true, () => false), 'sem internet, avisa em português');
  await p.unroute('**/api/equipe/relatorio**');

  // Endereços inválidos
  await p.goto(B + '/equipe/relatorio?mes=2026-99&empresa=nada');
  ok(await p.getByRole('heading', { name: 'Relatório mensal' }).isVisible(), 'mês e empresa que não existem não derrubam a página');
  await p.goto(B + '/equipe/relatorio?mes=2020-01');
  ok(await p.getByText('Nenhum documento aceito em janeiro de 2020.').isVisible() && await p.getByRole('button', { name: 'Baixar relatório' }).isDisabled(), 'mês vazio explica e não deixa baixar');
  const pedir = async (q, ctx = c) => (await ctx.request.get(`${B}/api/equipe/relatorio?${q}`)).status();
  ok(await pedir('mes=2026-99&formato=pdf&tipo=resumo') === 400 && await pedir(`mes=${mesPassado}&formato=exe&tipo=resumo`) === 400 && await pedir(`mes=${mesPassado}&formato=pdf&tipo=empresa&empresa=x`) === 404, 'pedidos inválidos recusados');
  ok(await pedir(`mes=${mesPassado}&formato=pdf&tipo=empresas`, await b.newContext()) === 401, 'sem login, nada é entregue');

  // Downloads com nomes de aprendizes ficam na auditoria (o resumo, sem nomes, não)
  const adm = await (await b.newContext()).newPage();
  await adm.goto(B + '/equipe/entrar');
  await adm.getByLabel('E-mail').fill('admin@exemplo.org');
  await adm.getByLabel('Senha').fill('atestados2026');
  await adm.getByRole('button', { name: 'Entrar', exact: true }).click();
  await adm.waitForURL('**/equipe/hoje');
  await adm.goto(B + '/equipe/triagem');
  await adm.goto(B + '/equipe/cadastros/auditoria?entidade=download');
  const baixados = (await adm.locator('ol > li').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  const mensais = baixados.filter((t) => t.includes('Relatório mensal'));
  ok(mensais.length === 2 && mensais.every((t) => t.includes('baixou') && t.includes(mesPassado.split('-').reverse().join('/'))) && mensais[0].includes(empresas[0].nome) && mensais[1].includes('um arquivo por empresa'), `auditoria registra quem baixou o relatório mensal (${mensais.length})`);
  ok(baixados.some((t) => /Lista: (Triagem|Aceitos|Enviados à empresa|Com o aprendiz)/.test(t) && /Documentos: \d+/.test(t)), 'auditoria registra quem baixou a lista sem documentos');

  // No celular nada passa da largura da tela
  const cel = await (await b.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, storageState: await c.storageState() })).newPage();
  const larguras = [];
  for (const u of [`/equipe/relatorio?mes=${mesPassado}`, empresas[0].href]) { await cel.goto(B + u); larguras.push(await cel.evaluate(() => document.documentElement.scrollWidth)); }
  ok(larguras.every((l) => l <= 360), `celular sem rolar para o lado (${larguras.join(', ')})`);

  ok(erros.length === 0, 'sem erros de JavaScript ' + erros.join(' | '));
  await b.close();
  fim();
})().catch(quebrou);
