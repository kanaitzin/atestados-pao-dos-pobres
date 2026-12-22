// Declaração de matrícula: dias e horário na turma, PDF para o aprendiz e para a equipe, e conferência pelo código.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const { B, SAIDA, tela, ok, fim, quebrou } = require('./comum');

async function textoDoPdf(bytes) {
  const { PDFiumLibrary } = await import('@hyzyla/pdfium');
  const lib = await PDFiumLibrary.init();
  const doc = await lib.loadDocument(bytes);
  const textos = [...doc.pages()].map((p) => p.getText());
  doc.destroy(); lib.destroy();
  return { paginas: textos.length, texto: textos.join('\n').replace(/\s+/g, ' ') };
}
const codigoEm = (t) => t.match(/\b[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}\b/)?.[0];

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const c = await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' });
  const a = await c.newPage();
  a.on('pageerror', (e) => erros.push(e.message));
  ok((await a.request.get(B + '/api/declaracao')).status() === 401, 'sem entrar, a declaração não sai');
  await a.goto(B + '/entrar');
  await a.getByLabel('CPF').fill('123.456.789-09');
  await a.getByLabel('Data de nascimento').fill('2008-05-10');
  await a.getByRole('button', { name: 'Entrar', exact: true }).click();
  await a.waitForURL('**/aprendiz/**');
  await a.goto(B + '/aprendiz');
  await a.getByRole('link', { name: 'Baixar declaração de matrícula' }).click();
  await a.waitForURL('**/aprendiz/declaracao');
  await a.screenshot({ path: tela('declaracao-aprendiz'), fullPage: true });
  const linhas = await a.locator('dl').innerText();
  ok(/Assistente Administrativo/.test(linhas) && /Manhã/.test(linhas) && /8h às 12h/.test(linhas), 'a tela mostra curso, turno, dias e horário antes de baixar');
  const [baixado] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: 'Baixar declaração (PDF)' }).click()]);
  const arquivo = path.join(SAIDA, 'declaracao.pdf');
  await baixado.saveAs(arquivo);
  const pdf = await textoDoPdf(fs.readFileSync(arquivo));
  const dias = linhas.match(/Dias\s+(.+)/)[1].trim();
  ok(pdf.paginas === 1 && ['Ana Demonstração Souza', '123.456.789-09', 'Assistente Administrativo', dias, '8h às 12h', '02/03/2026'].every((t) => pdf.texto.includes(t)), 'PDF de uma folha com nome, CPF, curso, turno, dias, horário e início');
  const codigo = codigoEm(pdf.texto);
  const resposta = await a.request.get(B + '/api/declaracao');
  ok(/Declara%C3%A7%C3%A3o%20de%20matr%C3%ADcula%20-%20Ana/.test(resposta.headers()['content-disposition']), 'o nome do arquivo diz o que é e de quem');
  ok(codigo && codigoEm((await textoDoPdf(await resposta.body())).texto) === codigo, 'baixar de novo no mesmo dia repete o código');

  // Quem recebeu o papel, sem login
  const fora = await (await b.newContext({ locale: 'pt-BR' })).newPage();
  fora.on('pageerror', (e) => erros.push(e.message));
  await fora.goto(B + '/conferir');
  await fora.getByLabel('Código').fill(codigo.toLowerCase().replace('-', ' '));
  await fora.getByRole('button', { name: 'Conferir' }).click();
  await fora.getByText('Declaração verdadeira').waitFor();
  const conferido = await fora.content();
  ok(conferido.includes('Ana Demonstração Souza') && conferido.includes('8h às 12h'), 'o código abre os mesmos dados, mesmo digitado em minúsculas');
  ok(!/123\.?456\.?789/.test(conferido), 'a conferência não mostra o CPF');
  await fora.screenshot({ path: tela('conferir'), fullPage: true });
  for (const ruim of ['ABCDE-FGHJK', 'x', "' or 1=1 --", '%00']) {
    await fora.goto(`${B}/conferir?codigo=${encodeURIComponent(ruim)}`);
    if (!(await fora.getByRole('main').getByRole('alert').isVisible())) ok(false, `código errado aceito: ${ruim}`);
  }
  ok(true, 'código errado avisa que não foi encontrado');

  // Equipe
  const s = await (await b.newContext({ viewport: { width: 1366, height: 900 }, locale: 'pt-BR' })).newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar', exact: true }).click();
  await s.waitForURL('**/triagem');
  await s.goto(B + '/equipe/cadastros/aprendizes');
  const outro = (await s.locator('tbody a[href*="/aprendizes/"]:not(:text("Ana Demonstração"))').first().getAttribute('href')).split('/').pop();
  await s.goto(B + '/equipe/cadastros/aprendizes?busca=Ana Demonstra');
  await s.locator('tbody a[href*="/aprendizes/"]').first().click();
  await s.waitForURL(/aprendizes\/[0-9a-f-]{36}/);
  const ana = s.url().split('/').pop();
  const [daEquipe] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Baixar declaração (PDF)' }).click()]);
  await daEquipe.saveAs(arquivo);
  ok(codigoEm((await textoDoPdf(fs.readFileSync(arquivo))).texto) === codigo, 'a secretaria baixa a mesma declaração pela ficha');
  const de = async (id) => (await a.request.get(`${B}/api/declaracao?aprendiz=${id}`)).status();
  ok((await de(outro)) === 401 && (await de(ana)) === 401, 'o aprendiz não baixa a declaração de outra pessoa');
  ok((await s.request.get(`${B}/api/declaracao?aprendiz=nao-existe`)).status() === 404, 'endereço inventado não derruba');

  // Horário da turma
  await s.goto(B + '/equipe/cadastros/turmas');
  await s.getByRole('link', { name: 'Assistente Administrativo · manhã', exact: true }).click();
  await s.getByLabel('Começa às').waitFor();
  await s.screenshot({ path: tela('turma-horario'), fullPage: true });
  const turma = s.url();
  const salvar = async (marcados, inicio, fimHora) => {
    await s.goto(turma);
    for (const d of ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']) await s.getByLabel(d, { exact: true }).setChecked(marcados.includes(d));
    await s.getByLabel('Começa às').fill(inicio);
    await s.getByLabel('Termina às').fill(fimHora);
    await s.getByRole('button', { name: 'Salvar turma' }).click();
  };
  await salvar(['segunda'], '12:00', '08:00');
  await s.getByText('precisa ser depois da hora em que começa').waitFor();
  ok(true, 'horário ao contrário é recusado, com o motivo');
  await salvar([], '', '');
  await s.waitForURL('**/turmas?ok=**');
  ok(await s.getByText('Falta preencher').first().isVisible(), 'a lista de turmas mostra onde falta o horário');
  await a.goto(B + '/aprendiz/declaracao');
  ok(await a.getByText('ainda não informou os dias').isVisible() && !(await a.getByRole('button', { name: /Baixar/ }).count()), 'sem horário na turma, o aprendiz vê o motivo e não baixa uma folha incompleta');
  ok((await a.request.get(B + '/api/declaracao')).status() === 409, 'e o servidor também recusa');
  await salvar(['terça', 'sábado', 'quinta'], '09:00', '11:30');
  await s.waitForURL('**/turmas?ok=**');
  await a.reload();
  ok(/terça, quinta e sábado/.test(await a.locator('dl').innerText()) && /9h às 11h30/.test(await a.locator('dl').innerText()), 'o horário novo já vale para o aprendiz');
  const nova = codigoEm((await textoDoPdf(await (await a.request.get(B + '/api/declaracao')).body())).texto);
  await fora.goto(`${B}/conferir?codigo=${codigo}`);
  ok(nova !== codigo && (await fora.getByText('8h às 12h').isVisible()), 'a declaração antiga continua valendo com o que dizia no dia');

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
