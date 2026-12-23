// Ensaio do primeiro dia em produção: banco só com dados-iniciais.sql + 1 admin por SQL (só Google).
const { chromium, devices } = require('playwright');
const B = 'http://localhost:3100';
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHOU') + ' ' + m); if (!c) falhas++; };

(async () => {
  const b = await chromium.launch();
  const erros = [];
  await fetch('http://localhost:3200/proximo', { method: 'POST', body: JSON.stringify({ email: 'coordenacao@exemplo.org', hd: 'exemplo.org', verificado: true }) });
  const a = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  a.on('pageerror', (e) => erros.push(e.message));
  await a.goto(B + '/equipe/entrar');
  ok(!(await a.getByText('atestados2026').count()), 'sem credenciais de demonstração na tela');
  await a.getByRole('link', { name: 'Entrar com Google' }).click();
  await a.waitForURL('**/equipe/hoje');
  await a.goto(B + '/equipe/triagem');
  ok((await a.locator('aside[aria-label="Menu da secretaria"]').innerText()).includes('Coordenação'), 'admin cadastrada por SQL entra pelo Google');
  ok((await a.getByText(/Nenhum|nada/i).count()) > 0 || (await a.locator('tbody tr').count()) === 0, 'triagem vazia no primeiro dia');

  // Empresa e importação
  await a.goto(B + '/equipe/cadastros/empresas');
  await a.getByLabel('Nova empresa parceira').fill('Empresa Parceira Teste');
  await a.getByRole('button', { name: 'Adicionar' }).click();
  await a.getByText('“Empresa Parceira Teste” cadastrado.').waitFor();
  await a.goto(B + '/equipe/cadastros/importar');
  await a.getByLabel('Planilha').setInputFiles(require('./comum').arq('importar.xlsx'));
  await a.getByRole('button', { name: 'Ver prévia' }).click();
  const botao = a.getByRole('button', { name: /Importar \d+ aprendiz/ });
  await botao.waitFor();
  const tabela = await a.locator('table').innerText();
  ok(tabela.includes('Joana Teste Importada') && tabela.includes('Ana Demonstração Souza'), 'prévia reconhece as turmas reais');
  await botao.click();
  await a.getByText('Importação concluída').waitFor();
  ok(true, 'importação aplicada');

  // Aprendiz importada envia um atestado pelo celular
  const p = await (await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(B + '/entrar');
  await p.getByLabel('CPF').fill('012.345.678-90');
  await p.getByLabel('Data de nascimento').fill('2009-03-15');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL('**/aprendiz/enviar');
  await p.getByText('Atestado médico').click();
  await p.getByLabel('Primeiro dia').fill(require('./comum').dias(-1));
  await p.getByLabel('Último dia').fill(require('./comum').dias(-1));
  await p.locator('input[name="arquivo-galeria"]').setInputFiles(require('./comum').arq('foto2.jpg'));
  await p.getByText('KB').first().waitFor();
  await p.getByLabel(/Confirmo que o documento/).check();
  await p.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await p.waitForURL('**/comprovante/**');
  const protocolo = await p.locator('p.font-titulo').innerText();
  ok(/^ATS-\d{4}-\d{6}$/.test(protocolo), 'aprendiz enviou: ' + protocolo);

  // Secretaria aceita e a turma aparece em Aceitos
  await a.goto(B + '/equipe/triagem');
  await a.getByRole('link', { name: /Joana Teste Importada/ }).first().click();
  await a.waitForURL('**/equipe/envio/**');
  await a.getByRole('button', { name: /Aceitar/ }).click();
  await a.waitForTimeout(800);
  await a.goto(B + '/equipe/retirada');
  ok((await a.locator('tbody').innerText()).includes('Suporte TI 2 · tarde'), 'aceito aparece em Aceitos com a turma real');

  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  await b.close();
  console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTUDO OK');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
