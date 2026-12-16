// Limite de 5 MB: foto grande é diminuída no navegador; PDF grande é barrado com a dica; o servidor também barra.
const { chromium, devices } = require('playwright');
const { B, arq, tela, ok, fim, quebrou } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' });
  const p = await c.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(B + '/entrar');
  await p.getByLabel('CPF').fill('123.456.789-09');
  await p.getByLabel('Data de nascimento').fill('2008-05-10');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL('**/enviar');
  await p.getByText('Atestado médico').click();

  await p.locator('input[name="arquivo-galeria"]').setInputFiles(arq('foto-grande.jpg'));
  const tamanho = p.locator('li span.text-suave').first();
  await tamanho.waitFor();
  const kb = Number((await tamanho.innerText()).replace(/\D/g, ''));
  ok(kb > 0 && kb < 5 * 1024, `foto de ~15 MB diminuída para ${kb} KB`);

  await p.locator('input[name="arquivo-galeria"]').setInputFiles(arq('grande.pdf'));
  const dica = p.locator('div[role=alert]', { hasText: 'grande demais' });
  await dica.waitFor();
  ok((await dica.innerText()).includes('5 MB'), 'PDF de 6 MB barrado com a dica');
  ok((await p.getByRole('button', { name: /^Remover / }).count()) === 1, 'só a foto ficou na lista de anexos');
  await dica.scrollIntoViewIfNeeded();
  await p.screenshot({ path: tela('dica-arquivo-grande', '6-dica-arquivo-grande.png'), fullPage: true });

  // Se alguém burlar o navegador, o servidor também recusa
  const r = await p.request.post(B + '/api/uploads', { data: { nome: 'grande.pdf', mime: 'application/pdf', tamanho: 6 * 1024 * 1024 } });
  ok(r.status() === 413, `servidor recusa arquivo acima de 5 MB (${r.status()})`);

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
