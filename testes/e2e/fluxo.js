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
  // Data digitada só com números, como no teclado do celular; e uma data que não existe
  await p.getByLabel('Data de nascimento').fill('');
  await p.getByLabel('Data de nascimento').pressSequentially('31022008');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.locator('p[role=alert]', { hasText: 'Confira a data' }).waitFor();
  ok(true, 'data de nascimento impossível (31/02) é apontada');
  await p.getByLabel('Data de nascimento').fill('');
  await p.getByLabel('Data de nascimento').pressSequentially('10052008');
  ok((await p.getByLabel('Data de nascimento').inputValue()) === '10/05/2008', 'nascimento digitado só com números vira 10/05/2008');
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
  if (process.env.SUPABASE_URL) await fetch(process.env.SUPABASE_URL + '/_exportacoes-de-teste', { method: 'POST' });
  await s.waitForURL('**/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar' }).click();
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  if (process.env.SUPABASE_URL) {
    // Abrir uma tela da equipe já apaga as exportações vencidas, sem esperar a limpeza diária
    let guardadas = [];
    for (let i = 0; i < 20; i++) {
      guardadas = (await (await fetch(process.env.SUPABASE_URL + '/_log')).json()).objetos.filter((o) => o.startsWith('exportacoes/'));
      if (!guardadas.includes('exportacoes/vencida.bin')) break;
      await s.waitForTimeout(250);
    }
    ok(guardadas.join() === 'exportacoes/recente.bin', `exportação vencida some quando a equipe abre uma tela, a recente fica (${guardadas.join(', ')})`);
  }
  await s.screenshot({ path: out('05-triagem') });
  // miniatura da lista é pequena (não baixa a foto inteira)
  const mini = await s.locator('button[aria-label^="Ver o documento"] img').first().getAttribute('src');
  const rm = await s.request.get(B + mini);
  const tamMini = (await rm.body()).length;
  ok(rm.headers()['content-type'] === 'image/webp' && tamMini > 100 && tamMini < 30 * 1024, `miniatura reduzida (${tamMini} bytes)`);
  // prévia na própria lista
  await s.getByRole('button', { name: /^Ver o documento de Ana Demonstração/ }).first().click();
  const previa = s.getByRole('dialog');
  await previa.locator('img, iframe').first().waitFor();
  const naPrevia = previa.locator('img');
  const todasCarregam = await naPrevia.evaluateAll(async (is) => (await Promise.all(is.map(async (i) => { await i.decode().catch(() => {}); return i.naturalWidth > 0; }))).every(Boolean));
  ok(await naPrevia.count() ? todasCarregam : await previa.locator('iframe').isVisible(), `equipe vê o documento na prévia da triagem (${await previa.locator('figure').count()} arquivo(s) juntos)`);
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
  const antes = await s.getByRole('button', { name: /^Ver o documento/ }).count();
  await s.getByRole('button', { name: /^Ver o documento/ }).first().click();
  const jan = s.getByRole('dialog');
  const nomeAntes = await jan.locator('h2').innerText();
  const protAntes = await jan.locator('h2 + p').innerText();
  await jan.press('ArrowRight');
  await s.waitForFunction((t) => document.querySelector('dialog h2 + p').textContent !== t, protAntes);
  await jan.press('ArrowLeft');
  await s.waitForFunction((t) => document.querySelector('dialog h2 + p').textContent === t, protAntes);
  ok((await jan.locator('h2').innerText()) === nomeAntes, 'setas do teclado andam entre os documentos na prévia');
  await jan.getByRole('button', { name: 'Aceitar documento' }).click();
  await jan.getByText(`Documento de ${nomeAntes} aceito.`).waitFor();
  ok((await jan.locator('h2 + p').innerText()) !== protAntes, 'depois de aceitar, a prévia já mostra o próximo');
  await s.waitForFunction((n) => document.querySelectorAll('button[aria-label^="Ver o documento"]').length === n - 1, antes);
  // sem "mostrar o próximo", a janela fecha e os filtros continuam
  await jan.getByRole('button', { name: 'Fechar prévia' }).click();
  await s.goto(B + '/equipe/triagem?turno=tarde&ordem=nome');
  const deTarde = await s.getByRole('button', { name: /^Ver o documento/ }).count();
  await s.getByRole('button', { name: /^Ver o documento/ }).first().click();
  await jan.getByLabel('Depois de decidir, mostrar o próximo').uncheck();
  const nomeTarde = await jan.locator('h2').innerText();
  await s.waitForTimeout(600);
  await jan.getByRole('button', { name: 'Aceitar documento' }).click();
  await jan.waitFor({ state: 'hidden' });
  await s.waitForTimeout(1200);
  ok(s.url().includes('turno=tarde') && (await s.getByRole('button', { name: /^Ver o documento/ }).count()) === deTarde - 1, 'aceitar pela prévia tira da lista e mantém os filtros');
  // desfazer: o aceito por engano volta para a Triagem
  await s.goto(B + '/equipe/retirada?busca=' + encodeURIComponent(nomeTarde) + '&ordem=nome');
  await s.locator('tbody a').first().click();
  await s.waitForURL('**/equipe/envio/**');
  ok(s.url().includes('volta='), 'o envio guarda os filtros da lista para voltar');
  await s.getByRole('button', { name: 'Voltar para a Triagem' }).click();
  await s.getByRole('button', { name: 'Aceitar documento' }).waitFor();
  ok((await s.locator('aside ol').last().innerText()).includes('Voltou para a Triagem'), 'decisão desfeita volta para a Triagem e fica no histórico');
  // retirada
  await s.goto(B + '/equipe/retirada');
  await s.screenshot({ path: out('07-retirada') });
  await s.getByRole('link', { name: 'Mês passado' }).click();
  await s.waitForURL('**de=**');
  const n = await s.locator('tbody tr td input[type=checkbox]').count();
  console.log('retirada mês passado, linhas:', n);
  await s.locator('tbody tr th input[type=checkbox]').first().check();
  await s.screenshot({ path: out('08-retirada-selecao') });
  const [dl] = await Promise.all([s.waitForEvent('download'), s.getByRole('button', { name: 'ZIP por turma' }).click()]);
  const zipPath = path.join(SAIDA, 'baixado.zip');
  await dl.saveAs(zipPath);
  ok(/^Atestados - [^%]+ - \S+ de \d{4}\.zip$/.test(dl.suggestedFilename()), `nome do ZIP diz a turma e o mês (${dl.suggestedFilename()})`);
  console.log('zip:', dl.suggestedFilename(), fs.statSync(zipPath).size, 'bytes');
  await s.waitForTimeout(1000);
  const aviso = await s.locator('p.text-ok').innerText().catch(() => '-');
  ok(/para Enviados à empresa\.$/.test(aviso), `ao baixar, passa para Enviados à empresa (${aviso})`);
  await s.goto(B + '/equipe/arquivo');
  const etapas = (await s.getByRole('navigation', { name: 'Principal' }).getByRole('link').allInnerTexts()).slice(0, 5).map((x) => x.split('\n')[0]);
  ok(etapas.join(' > ') === 'Hoje > Triagem > Aceitos > Enviados > Com o aprendiz', `menu na ordem das etapas (${etapas.join(' > ')})`);
  // Passou por engano: volta para Aceitos, e de novo para Enviados à empresa
  await s.locator('tbody tr td input[type=checkbox]').first().check();
  await s.getByRole('button', { name: 'Voltar para Aceitos' }).click();
  ok(await s.getByText('1 documento voltou para Aceitos.').waitFor().then(() => true), 'documento volta de Enviados à empresa para Aceitos');
  await s.screenshot({ path: out('09-arquivo') });
  const JSZip = require('jszip');
  const { PDFDocument } = require('pdf-lib');
  const baixar = async (alvo, nome) => {
    const [d] = await Promise.all([s.waitForEvent('download', { timeout: 120000 }), alvo.click()]);
    const destino = path.join(SAIDA, nome);
    await d.saveAs(destino);
    return { nome: d.suggestedFilename(), bytes: fs.readFileSync(destino) };
  };
  // Menu "Baixar esta lista"
  const daLista = async (rotulo, nome) => {
    await s.getByRole('button', { name: 'Baixar esta lista' }).click();
    const r = await baixar(s.getByRole('button', { name: new RegExp('^' + rotulo) }), nome);
    await s.getByRole('button', { name: 'Baixar esta lista' }).waitFor();
    return r;
  };
  // Só a lista
  for (const [rotulo, ext, assinatura] of [['Excel', 'xlsx', 'PK'], ['Word', 'docx', 'PK'], ['PDF', 'pdf', '%PDF']]) {
    const b = await daLista(`Só a lista em ${rotulo}`, 'lista.' + ext);
    ok(b.nome.endsWith('.' + ext) && b.bytes.subarray(0, 4).toString('latin1').startsWith(assinatura), `só a lista de Enviados à empresa em ${rotulo} (${b.nome})`);
  }
  // Com os documentos, filtrando um período para ficar leve
  await s.getByRole('link', { name: 'Mês passado' }).click();
  await s.waitForURL('**de=**');
  const nArq = await s.locator('tbody tr td input[type=checkbox]').count();
  const pdfC = await daLista('PDF completo', 'completo.pdf');
  const paginasC = (await PDFDocument.load(pdfC.bytes)).getPageCount();
  ok(pdfC.nome.endsWith(' - com documentos.pdf') && paginasC >= 1 + nArq, `PDF completo: relação e a folha de cada um dos ${nArq} documentos, com a ficha do aprendiz (${paginasC} páginas)`);
  const word = await JSZip.loadAsync((await daLista('Word completo', 'word.zip')).bytes);
  const nomesW = Object.keys(word.files).filter((n) => !n.endsWith('/'));
  const docx = await JSZip.loadAsync(await word.file(nomesW.find((n) => n.endsWith('.docx'))).async('uint8array'));
  const xmlW = await docx.file('word/document.xml').async('string');
  ok(nomesW.includes('LEIA-ME.txt') && nomesW.filter((n) => n.startsWith('anexos/')).length >= nArq && (xmlW.match(/<w:drawing>/g) || []).length > nArq,
    `Word completo: pacote com o .docx, a pasta de anexos (${nomesW.filter((n) => n.startsWith('anexos/')).length}) e a folha de cada documento dentro do Word`);
  const excel = await JSZip.loadAsync((await daLista('Excel completo', 'excel.zip')).bytes);
  const nomesE = Object.keys(excel.files).filter((n) => !n.endsWith('/'));
  const xlsx = await JSZip.loadAsync(await excel.file(nomesE.find((n) => n.endsWith('.xlsx'))).async('uint8array'));
  const relsE = await xlsx.file('xl/worksheets/_rels/sheet1.xml.rels').async('string');
  const anexosE = nomesE.filter((n) => n.startsWith('anexos/'));
  ok(xlsx.file('xl/worksheets/sheet2.xml') && xlsx.file('xl/drawings/drawing2.xml') && anexosE.length >= nArq && relsE.includes(`Target="${encodeURI(anexosE[0])}"`),
    'Excel completo: aba Documentos com as folhas e links "Abrir arquivo" para a pasta de anexos');
  // Por empresa: blocos na tela
  await s.getByLabel('Ordenar').selectOption('empresa_nome');
  await s.getByRole('button', { name: 'Filtrar' }).click();
  await s.waitForURL('**ordem=empresa_nome**');
  const blocos = await s.locator('tbody tr th').allInnerTexts();
  ok(blocos.length >= 1 && blocos.every((t) => t.trim().length > 0), `ordem por empresa separa a lista em blocos (${blocos.length} empresas)`);
  await s.screenshot({ path: out('09b-arquivo-por-empresa') });
  // Seleção: PDF completo só dos marcados
  await s.locator('tbody tr td input[type=checkbox]').first().check();
  const sel = await baixar(s.getByRole('button', { name: 'PDF completo' }), 'selecao.pdf');
  const paginasS = (await PDFDocument.load(sel.bytes)).getPageCount();
  ok(sel.bytes.subarray(0, 4).toString() === '%PDF' && paginasS >= 2, `PDF completo da seleção (${paginasS} páginas)`);
  // celular: aprendiz vê correção
  await p.goto(B + '/aprendiz');
  await p.screenshot({ path: out('10-aprendiz-correcao'), fullPage: true });
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await browser.close();
  fim();
})().catch(quebrou);
