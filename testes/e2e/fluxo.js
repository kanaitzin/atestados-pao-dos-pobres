const { chromium, devices } = require('playwright');
const fs = require('fs');
const { B, arq, tela, dias, ok, fim, quebrou, SAIDA } = require('./comum');
const path = require('path');
const out = (n) => tela(n);
(async () => {
  const browser = await chromium.launch();
  const erros = [];
  // ---- Aprendiz no celular
  const cel = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await cel.newPage();
  p.on('pageerror', (e) => erros.push('aprendiz: ' + e.message));
  await p.goto(B + '/');
  await p.screenshot({ path: out('01-inicio'), fullPage: true });
  await p.getByRole('link', { name: /Entrar como aluno/ }).click();
  await p.getByLabel('CPF').fill('123.456.789-00');
  await p.getByLabel('Data de nascimento').fill('2008-05-10');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.locator('p[role=alert]').waitFor();
  console.log('erro cpf inválido:', await p.locator('p[role=alert]').innerText());
  await p.getByLabel('CPF').fill('123.456.789-09');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL('**/aprendiz/enviar');
  await p.getByText('Atestado médico').click();
  await p.getByLabel('Primeiro dia').fill(dias(-5));
  await p.getByLabel('Último dia').fill(dias(-4));
  await p.locator('input[name="arquivo-galeria"]').setInputFiles(arq('foto-atestado.jpg'));
  await p.getByText('KB').first().waitFor();
  console.log('tamanho após compressão:', await p.locator('li span.text-suave').first().innerText());
  await p.screenshot({ path: out('02-enviar'), fullPage: true });
  // prévia grande antes de enviar
  await p.getByRole('button', { name: /^Ver maior:/ }).click();
  const ampla = p.getByRole('dialog');
  await ampla.locator('img').waitFor();
  ok(await ampla.locator('img').evaluate((i) => i.complete && i.naturalWidth > 0), 'aprendiz vê a foto grande antes de enviar');
  await p.screenshot({ path: out('02b-previa-aprendiz') });
  await ampla.getByRole('button', { name: 'Fechar prévia' }).click();
  await ampla.waitFor({ state: 'hidden' });
  await p.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await p.locator('p[role=alert]').waitFor();
  console.log('sem ciência:', await p.locator('p[role=alert]').innerText());
  await p.getByLabel(/Confirmo que o documento/).check();
  await p.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await p.waitForURL('**/comprovante/**');
  await p.waitForTimeout(900);
  await p.screenshot({ path: out('03-comprovante'), fullPage: true });
  const protocolo = await p.locator('p.font-titulo').innerText();
  console.log('protocolo novo:', protocolo);
  // reenvio do mesmo arquivo = duplicado
  await p.goto(B + '/aprendiz/enviar');
  await p.getByText('Atestado médico').click();
  await p.locator('input[name="arquivo-galeria"]').setInputFiles(arq('foto-atestado.jpg'));
  await p.getByText('KB').first().waitFor();
  await p.getByLabel(/Confirmo que o documento/).check();
  await p.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await p.locator('p[role=alert]').waitFor();
  console.log('duplicado:', await p.locator('p[role=alert]').innerText());
  await p.goto(B + '/aprendiz');
  await p.screenshot({ path: out('04-meus-envios'), fullPage: true });

  // ---- Secretaria no desktop
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  const s = await desk.newPage();
  s.on('pageerror', (e) => erros.push('equipe: ' + e.message));
  await s.goto(B + '/equipe/triagem');
  await s.waitForURL('**/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar' }).click();
  await s.waitForURL('**/equipe/triagem');
  await s.screenshot({ path: out('05-triagem') });
  // miniatura da lista é pequena (não baixa a foto inteira)
  const mini = await s.locator('button[aria-label^="Ver prévia do documento"] img').first().getAttribute('src');
  const rm = await s.request.get(B + mini);
  const tamMini = (await rm.body()).length;
  ok(rm.headers()['content-type'] === 'image/webp' && tamMini > 100 && tamMini < 30 * 1024, `miniatura reduzida (${tamMini} bytes)`);
  // prévia na própria lista
  await s.getByRole('button', { name: /^Ver prévia do documento de Ana Demonstração/ }).first().click();
  const previa = s.getByRole('dialog');
  await previa.locator('img, iframe').first().waitFor();
  const naPrevia = previa.locator('img');
  ok(await naPrevia.count() ? await naPrevia.evaluate(async (i) => { await i.decode().catch(() => {}); return i.naturalWidth > 0; }) : await previa.locator('iframe').isVisible(), 'equipe vê o documento na prévia da triagem');
  ok(await previa.getByRole('button', { name: 'Aceitar documento' }).isVisible(), 'prévia tem o botão Aceitar');
  ok(await previa.getByRole('button', { name: 'Recusar' }).isVisible(), 'prévia tem o botão ✕ Recusar');
  await s.screenshot({ path: out('05b-triagem-previa') });
  await previa.getByRole('button', { name: 'Fechar prévia' }).click();
  await previa.waitFor({ state: 'hidden' });
  await s.getByRole('link', { name: /Ana Demonstração/ }).first().click();
  await s.waitForURL('**/equipe/envio/**');
  await s.waitForTimeout(800);
  await s.screenshot({ path: out('06-detalhe') });
  await s.getByRole('button', { name: 'Aceitar documento' }).click();
  await s.waitForURL((u) => !u.pathname.includes('/envio/') || true);
  await s.waitForTimeout(800);
  console.log('após aceitar, url:', s.url());
  // pedir correção no próximo
  await s.getByRole('button', { name: 'Pedir correção' }).click();
  await s.getByRole('button', { name: /foto está cortada/ }).click();
  await s.getByRole('button', { name: 'Pedir correção' }).click();
  await s.waitForTimeout(800);
  // aceitar direto pela prévia da lista
  await s.goto(B + '/equipe/triagem');
  const antes = await s.getByRole('button', { name: /^Ver prévia do documento/ }).count();
  await s.getByRole('button', { name: /^Ver prévia do documento/ }).first().click();
  await s.getByRole('dialog').getByRole('button', { name: 'Aceitar documento' }).click();
  await s.waitForFunction((n) => document.querySelectorAll('button[aria-label^="Ver prévia do documento"]').length === n - 1, antes);
  ok(!(await s.getByRole('dialog').isVisible().catch(() => false)), 'aceitar pela prévia fecha a janela e tira o envio da triagem');
  // retirada
  await s.goto(B + '/equipe/retirada');
  await s.screenshot({ path: out('07-retirada') });
  await s.getByRole('link', { name: 'Mês passado' }).click();
  await s.waitForURL('**de=**');
  const n = await s.locator('tbody tr td input[type=checkbox]').count();
  console.log('retirada mês passado, linhas:', n);
  await s.locator('tbody tr th input[type=checkbox]').first().check();
  await s.screenshot({ path: out('08-retirada-selecao') });
  const [dl] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Baixar ZIP e mover para o Arquivo' }).click()]);
  const zipPath = path.join(SAIDA, 'baixado.zip');
  await dl.saveAs(zipPath);
  ok(/^Atestados - .+ - \S+ de \d{4}\.zip$/.test(dl.suggestedFilename()), `nome do ZIP diz a turma e o mês (${dl.suggestedFilename()})`);
  console.log('zip:', dl.suggestedFilename(), fs.statSync(zipPath).size, 'bytes');
  await s.waitForTimeout(1000);
  console.log('aviso:', await s.locator('p.text-ok').innerText().catch(() => '-'));
  await s.goto(B + '/equipe/arquivo');
  await s.screenshot({ path: out('09-arquivo') });
  for (const [rotulo, ext, assinatura] of [['Excel', 'xlsx', 'PK'], ['Word', 'docx', 'PK'], ['PDF', 'pdf', '%PDF']]) {
    const [baixado] = await Promise.all([s.waitForEvent('download'), s.getByRole('link', { name: rotulo, exact: true }).click()]);
    const destino = path.join(SAIDA, 'arquivo.' + ext);
    await baixado.saveAs(destino);
    const inicio = fs.readFileSync(destino).subarray(0, 4).toString('latin1');
    ok(baixado.suggestedFilename().endsWith('.' + ext) && inicio.startsWith(assinatura), `lista do Arquivo baixada em ${rotulo} (${baixado.suggestedFilename()})`);
  }
  // PDF único com a relação e os documentos
  await s.locator('tbody tr td input[type=checkbox]').first().check();
  const [unico] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Baixar PDF único' }).click()]);
  const pdfUnico = path.join(SAIDA, 'documentos.pdf');
  await unico.saveAs(pdfUnico);
  const bytes = fs.readFileSync(pdfUnico);
  const paginas = (await require('pdf-lib').PDFDocument.load(bytes)).getPageCount();
  ok(bytes.subarray(0, 4).toString() === '%PDF' && paginas >= 2, `PDF único com relação e documentos (${paginas} páginas)`);
  // celular: aprendiz vê correção
  await p.goto(B + '/aprendiz');
  await p.screenshot({ path: out('10-aprendiz-correcao'), fullPage: true });
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await browser.close();
  fim();
})().catch(quebrou);
