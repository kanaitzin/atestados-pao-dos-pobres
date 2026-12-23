// Declarações (matrícula, comparecimento e faltas): dias e horário na turma, PDF para o aprendiz e para a equipe, conferência e anulação.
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
  await a.getByRole('link', { name: 'Minhas declarações' }).click();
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
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  await s.goto(B + '/equipe/cadastros/aprendizes');
  const outro = (await s.locator('tbody a[href*="/aprendizes/"]:not(:text("Ana Demonstração"))').first().getAttribute('href')).split('/').pop();
  await s.goto(B + '/equipe/cadastros/aprendizes?busca=Ana Demonstra');
  await s.locator('tbody a[href*="/aprendizes/"]').first().click();
  await s.waitForURL(/aprendizes\/[0-9a-f-]{36}/);
  const ana = s.url().split('/').pop();
  const [daEquipe] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Baixar matrícula (PDF)' }).click()]);
  await daEquipe.saveAs(arquivo);
  ok(codigoEm((await textoDoPdf(fs.readFileSync(arquivo))).texto) === codigo, 'a secretaria baixa a mesma declaração pela ficha');
  const de = async (id) => (await a.request.get(`${B}/api/declaracao?aprendiz=${id}`)).status();
  ok((await de(outro)) === 401 && (await de(ana)) === 401, 'o aprendiz não baixa a declaração de outra pessoa');
  ok((await s.request.get(`${B}/api/declaracao?aprendiz=nao-existe`)).status() === 404, 'endereço inventado não derruba');

  // Comparecimento: só a equipe emite
  const pedido = { aprendiz: ana, dia: '2026-12-01', inicio: '08:00', fim: '12:00', atividade: 'Reunião' };
  const emitir = (quem, data) => quem.request.post(B + '/api/declaracao', { data });
  ok((await emitir(a, pedido)).status() === 401 && (await emitir(fora, pedido)).status() === 401, 'o aprendiz não consegue emitir o próprio comparecimento');
  ok((await s.request.post(B + '/api/declaracao', { form: pedido })).status() === 415, 'um formulário de outro site não emite declaração');
  for (const [ruim, situacao] of [[{ ...pedido, dia: '2999-01-01' }, 400], [{ ...pedido, fim: '07:00' }, 400], [{ ...pedido, atividade: '' }, 400], [{ ...pedido, aprendiz: 'x' }, 404], [[], 404], [null, 404]]) {
    const r = await emitir(s, ruim);
    if (r.status() !== situacao) ok(false, `comparecimento ruim: ${JSON.stringify(ruim)} deu ${r.status()}`);
  }
  await s.getByLabel('Dia', { exact: true }).fill('2026-12-01');
  await s.getByLabel('Chegou às').fill('13:30');
  await s.getByLabel('Saiu às').fill('15:00');
  await s.getByLabel('Atividade', { exact: true }).selectOption('outra');
  await s.getByLabel('Qual atividade?').fill('Visita técnica');
  const [comp] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'Baixar comparecimento (PDF)' }).click()]);
  await comp.saveAs(path.join(SAIDA, 'comparecimento.pdf'));
  const pdfComp = await textoDoPdf(fs.readFileSync(path.join(SAIDA, 'comparecimento.pdf')));
  const codComp = codigoEm(pdfComp.texto);
  ok(pdfComp.paginas === 1 && ['Ana Demonstração Souza', '01/12/2026, terça-feira', '13h30 às 15h', 'Visita técnica'].every((t) => pdfComp.texto.includes(t)), 'a secretaria emite o comparecimento com dia, horário e atividade');
  await a.goto(B + '/aprendiz/declaracao');
  const [compAluno] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: /Baixar Declaração de comparecimento.*Visita técnica/ }).click()]);
  await compAluno.saveAs(arquivo);
  ok(codigoEm((await textoDoPdf(fs.readFileSync(arquivo))).texto) === codComp, 'o comparecimento aparece para o aprendiz, que baixa a mesma folha');

  // Faltas justificadas: só o que foi aceito, sem o motivo
  await a.getByLabel('De', { exact: true }).fill('2026-01-01');
  const [faltas] = await Promise.all([a.waitForEvent('download'), a.getByRole('button', { name: 'Baixar faltas justificadas (PDF)' }).click()]);
  await faltas.saveAs(path.join(SAIDA, 'faltas.pdf'));
  const pdfFaltas = await textoDoPdf(fs.readFileSync(path.join(SAIDA, 'faltas.pdf')));
  const protocolos = [...new Set(pdfFaltas.texto.match(/ATS-\d{4}-\d+/g) ?? [])];
  await a.goto(B + '/aprendiz');
  const cartoes = await a.locator('main li').allInnerTexts();
  const aceitos = cartoes.filter((t) => /Aceito/i.test(t)).map((t) => t.match(/ATS-\d{4}-\d+/)?.[0]).filter(Boolean);
  ok(protocolos.length > 0 && protocolos.slice().sort().join() === aceitos.slice().sort().join(), `as faltas trazem só os documentos aceitos (${protocolos.length} de ${cartoes.length})`);
  ok(!/atestado|m[ée]dic|consulta|CID|exame|declara[çc][ãa]o de compar/i.test(pdfFaltas.texto), 'o motivo e o tipo do documento não aparecem na folha de faltas');
  const deFaltas = async (quem, q) => (await quem.request.get(`${B}/api/declaracao?tipo=faltas&${q}`)).status();
  ok((await deFaltas(a, 'de=2026-12-31&ate=2026-01-01')) === 400 && (await deFaltas(a, 'de=x')) === 400 && (await deFaltas(a, 'de=2024-01-01&ate=2024-01-02')) === 409, 'período errado ou sem faltas avisa em vez de gerar folha vazia');
  ok((await deFaltas(a, `de=2026-01-01&ate=2026-12-31&aprendiz=${outro}`)) === 401 && (await deFaltas(fora, 'de=2026-01-01&ate=2026-12-31')) === 401, 'ninguém baixa as faltas de outra pessoa');
  await fora.goto(`${B}/conferir?codigo=${codigoEm(pdfFaltas.texto)}`);
  ok((await fora.locator('tbody tr').count()) === protocolos.length && !/123\.?456\.?789/.test(await fora.content()), 'a conferência das faltas mostra os mesmos períodos, sem o CPF');
  await fora.screenshot({ path: tela('conferir-faltas'), fullPage: true });
  await a.goto(B + '/aprendiz/declaracao');
  await a.screenshot({ path: tela('declaracoes-aprendiz'), fullPage: true });

  // Anular
  await s.reload();
  await s.getByText(/^Já emitidas/).click();
  await s.screenshot({ path: tela('ficha-declaracoes'), fullPage: true });
  const item = s.locator('li', { hasText: 'Visita técnica' });
  const refazer = await item.getByRole('button', { name: /^Baixar/ }).count();
  const idComp = await s.locator('li', { hasText: 'Visita técnica' }).locator('input[name=id]').first().inputValue();
  ok((await a.request.get(`${B}/api/declaracao?id=${idComp}`)).status() === 200 && (await s.request.get(`${B}/api/declaracao?aprendiz=${outro}&id=${idComp}`)).status() === 404, 'uma declaração só abre na ficha da própria pessoa');
  await item.locator('summary').click();
  await item.getByRole('button', { name: 'Confirmar anulação' }).click();
  await item.getByText('Anulada', { exact: true }).waitFor();
  ok(refazer === 1 && (await a.request.get(`${B}/api/declaracao?id=${idComp}`)).status() === 404, 'depois de anulada, ninguém baixa mais');
  await fora.goto(`${B}/conferir?codigo=${codComp}`);
  ok(await fora.getByText('Declaração anulada.').isVisible() && !(await fora.getByRole('main').innerText()).includes('Ana'), 'quem confere vê que foi anulada, sem o nome');
  await a.reload();
  ok(!(await a.getByText('Visita técnica').count()), 'a anulada some da tela do aprendiz');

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
  ok(await a.getByText('ainda não informou os dias').isVisible() && !(await a.getByRole('button', { name: 'Baixar declaração (PDF)' }).count()), 'sem horário na turma, o aprendiz vê o motivo e não baixa uma folha incompleta');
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
