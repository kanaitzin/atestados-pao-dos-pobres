// Assinatura eletrônica: o aprendiz pede, só quem foi autorizado assina, a folha sai assinada e a conferência confirma.
const { chromium, devices } = require('playwright');
const { B, tela, ok, fim, quebrou } = require('./comum');

async function textoDoPdf(bytes) {
  const { PDFiumLibrary } = await import('@hyzyla/pdfium');
  const lib = await PDFiumLibrary.init();
  const doc = await lib.loadDocument(bytes);
  const t = [...doc.pages()].map((p) => p.getText()).join('\n').replace(/\s+/g, ' ');
  doc.destroy(); lib.destroy();
  return t;
}

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const vigiar = (p) => { p.on('pageerror', (e) => erros.push(e.message)); p.on('response', (r) => { if (r.status() >= 500) erros.push(`${r.status()} ${r.url()}`); }); return p; };
  const equipe = async (email) => {
    const p = vigiar(await (await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'pt-BR' })).newPage());
    await p.goto(B + '/equipe/entrar');
    await p.getByLabel('E-mail').fill(email);
    await p.getByLabel('Senha').fill('atestados2026');
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await p.waitForURL('**/equipe/hoje');
    await p.goto(B + '/equipe/triagem');
    return p;
  };
  const a = vigiar(await (await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' })).newPage());
  await a.goto(B + '/entrar');
  await a.getByLabel('CPF').fill('123.456.789-09');
  await a.getByLabel('Data de nascimento').fill('2008-05-10');
  await a.getByRole('button', { name: 'Entrar', exact: true }).click();
  await a.waitForURL('**/aprendiz/**');

  // Sem assinatura eletrônica: linha para assinar à mão. Um período só deste teste, para não misturar com os outros roteiros
  const url = B + '/api/declaracao?tipo=faltas&de=2026-01-02&ate=2026-12-22';
  const antes = await textoDoPdf(await (await a.request.get(url)).body());
  ok(antes.includes('Lisiane Botelho') && antes.includes('Coordenadora da Aprendizagem') && !antes.includes('Assinado eletronicamente'), 'sem assinatura, a folha traz a linha com o nome e o cargo de quem assina à mão');
  const codigo = antes.match(/\b[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}\b/)[0];
  const fora = vigiar(await (await b.newContext({ locale: 'pt-BR' })).newPage());
  await fora.goto(`${B}/conferir?codigo=${codigo}`);
  ok(await fora.getByText('Sem assinatura eletrônica.').isVisible(), 'a conferência diz que não há assinatura eletrônica');

  await a.goto(B + '/aprendiz/declaracao');
  const folha = a.locator('li', { hasText: '02/01/2026 a 22/12/2026' });
  await folha.getByRole('button', { name: /^Pedir assinatura/ }).click();
  await folha.getByText('Esperando assinatura').waitFor();
  ok(!(await folha.getByRole('button', { name: /^Pedir assinatura/ }).count()), 'o aprendiz pede a assinatura e vê que está esperando');
  await a.screenshot({ path: tela('assinatura-aprendiz'), fullPage: true });

  // Quem não foi autorizado não assina
  const s = await equipe('secretaria@exemplo.org');
  ok(!(await s.getByRole('link', { name: /^Assinaturas/ }).count()), 'a secretaria não vê o menu Assinaturas');
  await s.goto(B + '/equipe/assinaturas');
  ok(await s.getByText('Seu login não assina declarações.').isVisible() && !(await s.getByRole('checkbox').count()), 'e pelo endereço direto também não assina');
  await fora.goto(B + '/equipe/assinaturas');
  ok(/\/equipe\/entrar/.test(fora.url()), 'sem login, a tela não abre');

  // Coordenação
  const adm = await equipe('admin@exemplo.org');
  await adm.getByRole('link', { name: /^Assinaturas/ }).click();
  await adm.waitForURL('**/assinaturas');
  const item = adm.locator('main li', { hasText: '02/01/2026 a 22/12/2026' });
  const pdf = await adm.request.get(new URL(await item.getByRole('link', { name: /^Ver a folha/ }).getAttribute('href'), B).href);
  ok((await textoDoPdf(await pdf.body())).includes(codigo), 'antes de assinar, dá para abrir a folha');
  ok(await adm.getByRole('button', { name: 'Assinar', exact: true }).isDisabled(), 'nada vem marcado: sem escolher, não assina');
  await item.getByRole('checkbox').check();
  await adm.screenshot({ path: tela('assinaturas'), fullPage: true });
  await adm.getByRole('button', { name: 'Assinar 1 declaração' }).click();
  await adm.getByRole('main').getByRole('alert').getByText('Confirme que você conferiu').waitFor();
  ok(true, 'sem confirmar que conferiu, não assina');

  // Autorização retirada com a tela aberta
  const outra = await adm.context().newPage();
  const cargo = async (texto) => {
    await outra.goto(B + '/equipe/cadastros/equipe');
    await outra.getByRole('link', { name: /Administradora/ }).first().click();
    await outra.getByLabel(/^Assina declarações como/).fill(texto);
    await outra.getByRole('button', { name: 'Salvar', exact: true }).click();
    await outra.waitForURL('**ok=**');
  };
  await cargo('');
  await adm.getByLabel(/^Conferi as declarações/).check();
  await adm.getByRole('button', { name: 'Assinar 1 declaração' }).click();
  await adm.getByText(/não tem autorização|não assina declarações/).first().waitFor();
  await fora.goto(`${B}/conferir?codigo=${codigo}`);
  ok(await fora.getByText('Sem assinatura eletrônica.').isVisible(), 'quem perdeu a autorização não assina, mesmo com a tela aberta');
  await cargo('Coordenadora da Aprendizagem');

  await adm.goto(B + '/equipe/assinaturas');
  await item.getByRole('checkbox').check();
  await adm.getByLabel(/^Conferi as declarações/).check();
  await adm.getByRole('button', { name: 'Assinar 1 declaração' }).click();
  await adm.getByText('1 declaração assinada.').waitFor();
  ok(!(await item.count()), 'assinada, sai da fila');

  const pdfDepois = await (await a.request.get(url)).body();
  require('fs').writeFileSync(tela('assinada').replace('.png', '.pdf'), pdfDepois);
  const depois = await textoDoPdf(pdfDepois);
  ok(depois.includes(codigo) && /Assinado eletronicamente por Administradora \(demonstração\) Coordenadora da Aprendizagem em \d\d\/\d\d\/\d{4} às \d\dh\d\d/.test(depois) && !depois.includes('Lisiane'), 'a mesma folha agora sai assinada, com nome, cargo, data e hora de quem assinou de verdade');
  await a.goto(B + '/aprendiz/declaracao');
  ok(await folha.getByText('Assinada', { exact: true }).isVisible(), 'o aprendiz vê "Assinada"');
  await fora.goto(`${B}/conferir?codigo=${codigo}`);
  ok(await fora.getByText(/Assinada eletronicamente por/).isVisible(), 'a conferência mostra quem assinou e quando');
  await fora.screenshot({ path: tela('conferir-assinada'), fullPage: true });
  await adm.goto(B + '/equipe/cadastros/auditoria?entidade=declaracao');
  ok(/assinou/.test(await adm.locator('main').innerText()), 'a assinatura fica na auditoria');
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
