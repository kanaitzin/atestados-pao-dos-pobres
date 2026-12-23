// Auditoria automática de acessibilidade (axe-core, WCAG 2.1 A/AA) nas telas principais.
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const B = 'http://localhost:3100';

async function auditar(p, nome) {
  // O título chega um instante depois da tela; se não chegar, o teste falha aqui
  await p.waitForFunction(() => document.title.trim() !== '');
  // Botão que acabou de ser liberado ainda está mudando de cor: mede só depois que as transições terminam
  await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
  await p.addScriptTag({ path: AXE });
  const r = await p.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const res = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } });
    return res.violations.map((v) => ({ id: v.id, impacto: v.impact, ajuda: v.help, alvos: v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n').slice(1, 2).join('')) , n: v.nodes.length }));
  });
  console.log(`\n== ${nome}: ${r.length ? r.length + ' problema(s)' : 'OK'}`);
  for (const v of r) {
    console.log(`  [${v.impacto}] ${v.id} (${v.n}x): ${v.ajuda}`);
    for (const a of v.alvos) console.log('      ' + a);
  }
  return r.length;
}

(async () => {
  const b = await chromium.launch();
  let total = 0;
  // Aprendiz no celular
  const cel = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await cel.newPage();
  await p.goto(B + '/'); total += await auditar(p, 'início');
  await p.goto(B + '/privacidade'); total += await auditar(p, 'privacidade');
  await p.goto(B + '/conferir?codigo=ABCDE-FGHJK'); total += await auditar(p, 'conferir declaração');
  await p.goto(B + '/pagina-que-nao-existe'); total += await auditar(p, 'página não encontrada');
  await p.goto(B + '/equipe/entrar'); total += await auditar(p, 'entrar (equipe, celular)');
  await p.goto(B + '/entrar'); total += await auditar(p, 'entrar (aprendiz)');
  await p.getByLabel('CPF').fill('123.456.789-09');
  await p.getByLabel('Data de nascimento').fill('2008-05-10');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL('**/aprendiz/**');
  await p.goto(B + '/aprendiz'); total += await auditar(p, 'meus envios');
  const comp = await p.locator('a[href*="/aprendiz/comprovante/"]').first().getAttribute('href');
  await p.goto(B + '/aprendiz/enviar'); total += await auditar(p, 'enviar');
  await p.goto(B + '/aprendiz/declaracao'); total += await auditar(p, 'minhas declarações');
  await p.goto(B + '/aprendiz/pedidos?tipo=outro'); total += await auditar(p, 'pedidos do aprendiz');
  if (comp) { await p.goto(B + comp); total += await auditar(p, 'comprovante'); }

  // Equipe no computador
  const pc = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const s = await pc.newPage();
  await s.goto(B + '/equipe/entrar'); total += await auditar(s, 'entrar (equipe)');
  await s.getByLabel('E-mail').fill('admin@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar' }).click();
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  total += await auditar(s, 'triagem');
  for (const v of ['retirada', 'arquivo', 'aprendiz']) { await s.goto(B + '/equipe/' + v); total += await auditar(s, v); }
  await s.goto(B + '/equipe/triagem');
  const det = await s.locator('tbody a').first().getAttribute('href');
  if (det) { await s.goto(B + det); total += await auditar(s, 'detalhe do envio'); }
  await s.goto(B + '/equipe/divulgacao'); total += await auditar(s, 'divulgação');
  await s.goto(B + '/equipe/relatorio');
  await s.getByRole('link', { name: 'Mês passado' }).click();
  await s.waitForURL('**mes=**');
  await s.getByRole('button', { name: 'Baixar relatório' }).click();
  total += await auditar(s, 'relatório mensal (menu de baixar aberto)');
  await s.keyboard.press('Escape');
  await s.locator('tbody a').first().click();
  await s.waitForURL('**empresa=**');
  total += await auditar(s, 'relatório de uma empresa');
  for (const v of ['novos', 'andamento', 'concluidos']) {
    await s.goto(B + '/equipe/pedidos?ver=' + v); total += await auditar(s, 'pedidos ' + v);
  }
  await s.goto(B + '/equipe/hoje'); total += await auditar(s, 'hoje');
  await s.goto(B + '/equipe/assinaturas'); total += await auditar(s, 'assinaturas');
  for (const c of ['aprendizes', 'aprendizes/novo', 'turmas', 'turmas/nova', 'empresas', 'cursos', 'tipos', 'importar', 'equipe', 'equipe/nova', 'auditoria', 'retencao']) {
    await s.goto(B + '/equipe/cadastros/' + c); total += await auditar(s, 'cadastros/' + c);
  }
  await s.goto(B + '/equipe/cadastros/turmas');
  await s.locator('tbody tr', { has: s.locator('td:last-child', { hasText: /[1-9]/ }) }).locator('a').first().click();
  await s.getByLabel(/^Marcar todos/).check();
  await s.getByRole('button', { name: 'Desativar' }).click();
  await s.getByRole('button', { name: 'Sim, desativar' }).waitFor();
  total += await auditar(s, 'ficha da turma (confirmação aberta)');
  // Equipe no celular: filtros recolhidos atrás de "Mais filtros", busca sempre à vista
  const celEq = await (await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, storageState: await pc.storageState() })).newPage();
  await celEq.goto(B + '/equipe/triagem?turno=tarde');
  const recolhido = !(await celEq.getByLabel('Turma').isVisible()) && (await celEq.getByLabel('Nome, CPF ou protocolo').isVisible());
  const botao = celEq.getByRole('button', { name: /Mais filtros/ });
  const contagem = (await botao.innerText()).includes('1');
  await botao.click();
  const aberto = await celEq.getByLabel('Turma').isVisible() && await celEq.getByRole('link', { name: 'Mês passado' }).isVisible();
  console.log(`${recolhido && contagem && aberto ? 'OK    ' : 'FALHOU'} celular: filtros recolhidos, contam os ativos e abrem`);
  if (!(recolhido && contagem && aberto)) total++;
  total += await auditar(celEq, 'triagem (celular, filtros abertos)');

  // Nenhuma lista rola para o lado no celular
  for (const u of ['triagem', 'retirada', 'arquivo', 'aprendiz', 'cadastros/aprendizes', 'cadastros/empresas', 'cadastros/tipos']) {
    await celEq.goto(B + '/equipe/' + u);
    const sobra = await celEq.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.overflow-x-auto')].map((e) => e.scrollWidth - e.clientWidth)));
    console.log(`${sobra <= 1 ? 'OK    ' : 'FALHOU'} celular: ${u} cabe na tela${sobra > 1 ? ` (sobram ${sobra}px)` : ''}`);
    if (sobra > 1) total++;
  }
  await celEq.goto(B + '/equipe/triagem');

  // Prévia no celular: a imagem e os botões de decisão cabem e dá para chegar neles
  await celEq.getByRole('button', { name: /^Ver o documento/ }).first().click();
  const janela = celEq.getByRole('dialog');
  const aceitar = janela.getByRole('button', { name: 'Aceitar documento' });
  await aceitar.scrollIntoViewIfNeeded();
  const caixa = await aceitar.boundingBox();
  const vp = celEq.viewportSize();
  const alcanca = !!caixa && caixa.y >= 0 && caixa.y + caixa.height <= vp.height && caixa.x >= 0 && caixa.x + caixa.width <= vp.width;
  console.log(`${alcanca ? 'OK    ' : 'FALHOU'} celular: na prévia dá para chegar no Aceitar`);
  if (!alcanca) total++;
  await celEq.screenshot({ path: require('./comum').tela('celular-previa') });
  total += await auditar(celEq, 'prévia aberta (celular)');

  // Computador: tudo à vista, sem o botão
  await s.goto(B + '/equipe/triagem');
  const semExtras = await s.getByLabel('Turma').isVisible() && !(await s.getByLabel('Curso').isVisible());
  await s.getByRole('button', { name: /Mais filtros/ }).click();
  const pcOk = semExtras && await s.getByLabel('Curso').isVisible() && await s.getByLabel('Prazo de 48h').isVisible();
  console.log(`${pcOk ? 'OK    ' : 'FALHOU'} computador: filtros principais à vista, os outros em "Mais filtros"`);
  await s.getByRole('button', { name: 'Baixar esta lista' }).click();
  total += await auditar(s, 'triagem (menu de baixar e filtros abertos)');
  if (!pcOk) total++;

  await b.close();
  console.log(`\nTOTAL: ${total} tipo(s) de problema`);
  process.exit(total ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
