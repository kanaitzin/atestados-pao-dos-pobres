// Aluno novo, do começo ao fim: a secretaria cadastra, a pessoa entra e usa tudo, os dados são corrigidos e, no fim, ela sai do programa.
// Também roda no site de demonstração publicado: BASE_URL=https://... node testes/e2e/aluno-novo.js (a pessoa fictícia fica desativada no fim).
const { chromium, devices } = require('playwright');
const { B, arq, dias, tela, ok, fim, quebrou } = require('./comum');

const NOME = 'Aluno Fictício de Teste', CPF = '111.444.777-35'; // CPF de exemplo, usado em manuais
(async () => {
  const b = await chromium.launch();
  const erros = [];
  const vigiar = (p) => { p.on('pageerror', (e) => erros.push(e.message)); p.on('response', (r) => { if (r.status() >= 500) erros.push(`${r.status()} ${r.url()}`); }); return p; };
  const novoCelular = async () => vigiar(await (await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' })).newPage());
  const entrar = async (p, nascimento) => {
    await p.goto(B + '/entrar');
    await p.getByLabel('CPF').pressSequentially(CPF.replace(/\D/g, ''));
    await p.getByLabel('Data de nascimento').pressSequentially(nascimento);
    await p.getByRole('button', { name: 'Entrar', exact: true }).click();
    await Promise.race([p.waitForURL('**/aprendiz/**'), p.locator('#erro-entrar').waitFor()]);
    return p.url().includes('/aprendiz');
  };

  const s = vigiar(await (await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'pt-BR' })).newPage());
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar', exact: true }).click();
  await s.waitForURL('**/triagem');
  const abrirFicha = async () => {
    await s.goto(B + '/equipe/cadastros/aprendizes?inativos=1&busca=' + CPF);
    const link = s.locator('tbody a[href*="/aprendizes/"]').first();
    if (!(await link.count())) return false;
    await link.click();
    await s.waitForURL(/aprendizes\/[0-9a-f-]{36}/);
    return true;
  };
  const salvar = async () => { await s.getByRole('button', { name: 'Salvar aprendiz' }).click(); await s.locator('p[role=alert], p[role=status]:not(:empty)').first().waitFor(); };

  // 1. Cadastro (no site publicado, uma rodada anterior pode ter deixado a pessoa desativada)
  const celular = await novoCelular();
  if (!(await abrirFicha())) {
    ok(!(await entrar(celular, '15032009')), 'antes do cadastro, a pessoa não entra');
    await s.goto(B + '/equipe/cadastros/aprendizes');
    await s.getByRole('link', { name: 'Novo aprendiz' }).click();
    await s.waitForURL('**/novo');
  }
  await s.getByLabel('Nome completo').fill('  Aluno   Fictício de Teste ');
  await s.getByLabel('CPF').fill(CPF);
  await s.getByLabel('Data de nascimento').fill('2009-03-15');
  await s.getByLabel('E-mail (para avisos)').fill('aluno.teste@exemplo.com');
  await s.locator('#turma_id').selectOption({ label: 'Gastronomia · tarde' });
  await s.locator('#empresa_id').selectOption({ label: 'Hospital Modelo' });
  await s.getByLabel(/^Ativo/).check();
  await salvar();
  ok(/\?ok=/.test(s.url()), 'a secretaria cadastra o aluno: ' + (await s.locator('p[role=alert], p[role=status]:not(:empty)').first().innerText()));

  // 2. Primeiro acesso e uso
  ok(await entrar(celular, '15032009'), 'o aluno entra na hora, com CPF e nascimento');
  await celular.goto(B + '/aprendiz');
  ok(/Gastronomia · tarde · Hospital Modelo/.test(await celular.getByRole('main').innerText()), 'vê a própria turma e empresa');
  await celular.goto(B + '/aprendiz/enviar');
  await celular.getByText('Atestado médico').click();
  await celular.getByLabel('Primeiro dia').fill(dias(-1));
  await celular.getByLabel('Último dia').fill(dias(-1));
  await celular.locator('input[name="arquivo-galeria"]').setInputFiles(arq('foto2.jpg'));
  await celular.getByText('KB').first().waitFor();
  await celular.getByLabel(/Confirmo que o documento/).check();
  await celular.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await celular.waitForURL('**/comprovante/**');
  const protocolo = (await celular.locator('p.font-titulo').innerText()).trim();
  ok(/^ATS-\d{4}-\d+$/.test(protocolo), `manda um atestado e recebe o protocolo ${protocolo}`);
  await s.goto(B + '/equipe/triagem?busca=' + protocolo);
  ok((await s.getByText(NOME).count()) > 0, 'o atestado chega na Triagem com o nome certo');
  await celular.goto(B + '/aprendiz/declaracao');
  ok(/Gastronomia/.test(await celular.locator('dl').innerText()) && (await celular.request.get(B + '/api/declaracao')).status() === 200, 'baixa a declaração de matrícula');
  await celular.goto(B + '/aprendiz/pedidos?tipo=certificado');
  await celular.getByRole('button', { name: 'Enviar pedido' }).click();
  await celular.getByText(/Pedido enviado!|Você já fez esse pedido/).waitFor();
  ok(true, 'faz um pedido à secretaria');

  // 3. A secretaria corrige: o que vale é o dado novo
  await abrirFicha();
  await s.getByLabel('Data de nascimento').fill('2009-03-16');
  await s.locator('#turma_id').selectOption({ label: 'Gastronomia · manhã' });
  await salvar();
  await celular.goto(B + '/aprendiz');
  ok(/Gastronomia · manhã/.test(await celular.getByRole('main').innerText()), 'a turma nova aparece sem precisar entrar de novo');
  const outro = await novoCelular();
  ok(!(await entrar(outro, '15032009')) && (await entrar(outro, '16032009')), 'nascimento corrigido: o errado para de entrar e o certo entra');

  // 4. Datas que não podem passar, e as que precisam passar
  await abrirFicha();
  await s.getByLabel('Data de nascimento').fill('2024-03-16');
  await salvar();
  ok(await s.getByText('Confira o ano de nascimento').isVisible(), 'ano de nascimento digitado errado (2024) é recusado');
  await s.getByLabel('Data de nascimento').fill('1985-03-16');
  await s.getByRole('button', { name: 'Salvar aprendiz' }).click();
  ok(await s.waitForURL('**?ok=**', { timeout: 10000 }).then(() => true, () => false), 'aprendiz com deficiência pode ter mais de 24 anos: 1985 é aceito');

  // 5. Saiu do programa
  await abrirFicha();
  await s.getByLabel('Data de nascimento').fill('2009-03-16');
  await s.getByLabel(/^Ativo/).uncheck();
  await salvar();
  await celular.goto(B + '/aprendiz');
  ok(/\/entrar/.test(celular.url()), 'desativado: quem estava dentro sai na hora');
  ok(!(await entrar(outro, '16032009')), 'e não entra mais');
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
