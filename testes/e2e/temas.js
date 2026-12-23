// Aparência: o botão está no alto de toda tela, a cor escolhida vale em todo lugar e o texto continua legível em todas elas.
const { chromium, devices } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const { B, ok, fim, quebrou } = require('./comum');

const TEMAS = ['institucional', 'rs', 'brasil', 'roxo', 'azul', 'rosa', 'vermelho', 'laranja', 'amarelo', 'verde', 'turquesa', 'arco-iris', 'neon'];
const CELULAR = { ...devices['Pixel 7'], deviceScaleFactor: 1 };

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await c.newPage();
  const erros = [];
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text().slice(0, 160)); });
  const tema = (q) => q.evaluate(() => document.documentElement.dataset.tema);
  const fundo = (q, s) => q.locator(s).first().evaluate((e) => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor);
  const abrir = (q) => q.getByRole('button', { name: 'Aparência' }).click();

  // Escolhe na página inicial, sem login
  await p.goto(B + '/');
  ok((await tema(p)) === 'institucional', 'sem escolha, valem as cores da Fundação');
  await abrir(p);
  const janela = p.getByRole('dialog', { name: 'Aparência' });
  ok((await janela.locator('button[data-tema]').count()) === TEMAS.length, `a janela mostra as ${TEMAS.length} opções`);
  const amostras = await janela.locator('button[data-tema] > span:first-child > span:first-child').evaluateAll((l) => l.map((e) => getComputedStyle(e).backgroundImage));
  ok(new Set(amostras).size === TEMAS.length, 'cada amostra mostra as próprias cores');
  await janela.getByRole('button', { name: 'Rio Grande do Sul' }).click();
  ok((await tema(p)) === 'rs' && (await janela.getByRole('button', { name: 'Rio Grande do Sul' }).getAttribute('aria-pressed')) === 'true', 'escolher troca na hora');
  await p.keyboard.press('Escape');
  ok(!(await janela.isVisible()) && await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Aparência'), 'Esc fecha a janela e devolve o foco ao botão');

  // Vale na entrada, depois do login e ao recarregar
  await p.getByRole('link', { name: /Entrar como colaborador/ }).click();
  await p.waitForURL('**/equipe/entrar');
  ok((await tema(p)) === 'rs', 'a cor continua ao trocar de tela');
  await p.getByLabel('E-mail').fill('admin@exemplo.org');
  await p.getByLabel('Senha').fill('atestados2026');
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await p.waitForURL('**/equipe/hoje');
  await p.goto(B + '/equipe/triagem');
  await p.reload();
  ok((await tema(p)) === 'rs' && (await fundo(p, '#menu-lateral')).includes('rgb(10, 66, 36)'), 'a cor vale no painel da equipe, inclusive no menu, e continua ao recarregar');

  // Outra aba aberta acompanha
  const outra = await c.newPage();
  await outra.goto(B + '/privacidade');
  await outra.waitForLoadState('networkidle');
  await abrir(p); await janela.getByRole('button', { name: 'Brasil' }).click(); await p.keyboard.press('Escape');
  ok(await outra.waitForFunction(() => document.documentElement.dataset.tema === 'brasil', null, { timeout: 5000 }).then(() => true, () => false), 'a outra aba aberta troca junto');
  await outra.close();

  // Cartaz e impressão: sempre nas cores da Fundação
  await p.goto(B + '/equipe/divulgacao');
  ok((await fundo(p, 'article .bg-noite')).includes('rgb(0, 50, 98)'), 'o cartaz continua nas cores da Fundação');
  await p.emulateMedia({ media: 'print' });
  ok((await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cor-noite').trim())) === '#003262', 'na impressão valem as cores da Fundação');
  await p.emulateMedia({ media: null });

  // Aprendiz no celular
  const cel = await b.newContext(CELULAR);
  const a = await cel.newPage();
  await a.goto(B + '/entrar');
  await a.getByLabel('CPF').fill('123.456.789-09');
  await a.getByLabel('Data de nascimento').fill('2008-05-10');
  await a.getByRole('button', { name: 'Entrar', exact: true }).click();
  await a.waitForURL('**/aprendiz/**');
  await a.goto(B + '/aprendiz');
  await abrir(a);
  await a.getByRole('dialog', { name: 'Aparência' }).getByRole('button', { name: 'Roxo vibrante' }).click();
  await a.getByRole('button', { name: 'Fechar' }).click();
  await a.goto(B + '/aprendiz/enviar');
  ok((await tema(a)) === 'roxo', 'o aprendiz também escolhe a cor no celular');

  // Todas as telas, em todas as cores: tem o botão, não rola para o lado e o contraste é AA
  await p.goto(B + '/equipe/triagem');
  const envio = await p.locator('tbody a').first().getAttribute('href');
  await a.goto(B + '/aprendiz');
  const comprovante = await a.locator('a[href*="/aprendiz/comprovante/"]').first().getAttribute('href');
  const celEquipe = await b.newContext({ ...CELULAR, storageState: await c.storageState() });
  const telas = [
    ...['/', '/entrar', '/equipe/entrar', '/privacidade', '/conferir', '/pagina-que-nao-existe'].map((r) => [cel, r]),
    ...['/aprendiz', '/aprendiz/enviar', '/aprendiz/declaracao', '/aprendiz/pedidos?tipo=outro', comprovante].map((r) => [cel, r]),
    ...['hoje', 'triagem', 'retirada', 'arquivo', 'aprendiz', 'relatorio', 'divulgacao', 'cadastros/aprendizes', 'cadastros/aprendizes/novo', 'pedidos', 'pedidos?ver=concluidos', 'assinaturas', 'cadastros/turmas', 'cadastros/turmas/nova', 'cadastros/importar', 'cadastros/equipe', 'cadastros/auditoria', 'cadastros/retencao'].map((r) => [c, '/equipe/' + r]), [c, envio],
    ...['/equipe/triagem', '/equipe/relatorio', envio].map((r) => [celEquipe, r]),
  ];
  const achados = [];
  const fila = [...telas];
  await Promise.all([1, 2, 3].map(async () => {
    for (let t; (t = fila.shift());) {
      const q = await t[0].newPage();
      const onde = `${t[1]}${t[0] === c ? '' : ' (celular)'}`;
      await q.goto(B + t[1]);
      await q.waitForLoadState('networkidle');
      if (!(await q.getByRole('button', { name: 'Aparência' }).isVisible())) achados.push(`${onde}: sem o botão Aparência`);
      // O botão não cobre a logo, nem com a placa branca do tema escuro (.5rem de cada lado)
      if (await q.evaluate(() => {
        const botao = [...document.querySelectorAll('button[aria-label="Aparência"]')].map((e) => e.getBoundingClientRect()).find((r) => r.width);
        return [...document.querySelectorAll('.logo')].map((e) => e.getBoundingClientRect()).some((r) => r.width && botao && r.left - 8 < botao.right && r.right + 8 > botao.left && r.top - 8 < botao.bottom && r.bottom + 8 > botao.top);
      })) achados.push(`${onde}: o botão Aparência cobre a logo`);
      await q.addScriptTag({ path: AXE });
      await q.addStyleTag({ content: '*{transition:none!important;animation:none!important}' });
      for (const x of TEMAS) {
        const [contraste, largura] = await q.evaluate(async (tm) => {
          document.documentElement.dataset.tema = tm;
          // eslint-disable-next-line no-undef
          const r = await axe.run(document, { runOnly: ['color-contrast'] });
          return [r.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')} ${n.any[0]?.data?.fgColor} sobre ${n.any[0]?.data?.bgColor} = ${n.any[0]?.data?.contrastRatio}`)), document.documentElement.scrollWidth > innerWidth];
        }, x);
        for (const l of contraste.slice(0, 3)) achados.push(`${x} ${onde}: ${l}`);
        if (largura) achados.push(`${x} ${onde}: rola para o lado`);
      }
      await q.close();
    }
  }));
  for (const l of achados) console.log('   ' + l);
  ok(achados.length === 0, `${telas.length} telas em ${TEMAS.length} cores: botão no alto, sem rolar para o lado e contraste AA` + (achados.length ? ` (${achados.length} problemas)` : ''));
  ok(erros.length === 0, 'nenhum erro no navegador ao trocar as cores' + (erros.length ? ': ' + erros[0] : ''));
  await b.close();
  fim();
})().catch(quebrou);
