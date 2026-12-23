// Aluno novo, do começo ao fim: a secretaria cadastra, a pessoa entra e usa tudo, os dados são corrigidos e, no fim, ela sai do programa.
// Também roda no site de demonstração publicado: BASE_URL=https://... node testes/e2e/aluno-novo.js (a pessoa fictícia fica desativada no fim).
const { chromium, devices } = require('playwright');
const { B, dias, tela, ok, fim, quebrou } = require('./comum');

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
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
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
  await s.getByLabel('Telefone (opcional)').fill('(51) 99999-0000');
  await s.locator('#turma_id').selectOption({ label: 'Gastronomia · tarde' });
  await s.locator('#empresa_id').selectOption({ label: 'Hospital Modelo' });
  await s.getByLabel(/^Ativo/).check();
  await salvar();
  ok(/\?ok=/.test(s.url()), 'a secretaria cadastra o aluno: ' + (await s.locator('p[role=alert], p[role=status]:not(:empty)').first().innerText()));

  // Mensagem de boas-vindas: aberta logo depois do cadastro (na repetição no site publicado, a pessoa já existe e ela fica recolhida)
  if (!/aprendizes\/[0-9a-f-]{36}/.test(s.url())) { await abrirFicha(); await s.getByText('Mensagem de boas-vindas').click(); }
  const boas = s.locator('details', { hasText: 'Mensagem de boas-vindas' });
  const mensagem = await boas.locator('pre').innerText();
  ok(mensagem.startsWith('Oi, Aluno!') && mensagem.includes(B + '/entrar') && !/1114447|111\.444|2009/.test(mensagem), 'a mensagem de boas-vindas tem o nome e o endereço certos, sem CPF nem nascimento');
  const zap = new URL(await boas.getByRole('link', { name: 'Abrir no WhatsApp' }).getAttribute('href'));
  ok(zap.host === 'wa.me' && zap.pathname === '/5551999990000' && zap.searchParams.get('text') === mensagem, 'o botão do WhatsApp leva o número e o texto inteiros');
  await s.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: B });
  await boas.getByRole('button', { name: 'Copiar mensagem' }).click();
  await boas.getByText('Copiada!').waitFor();
  ok((await s.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '') === mensagem, '"Copiar mensagem" copia o texto');
  await s.evaluate(() => scrollTo(0, 0));
  await s.screenshot({ path: tela('boas-vindas') });

  // 2. Primeiro acesso e uso
  ok(await entrar(celular, '15032009'), 'o aluno entra na hora, com CPF e nascimento');
  await celular.goto(B + '/aprendiz');
  ok(/Gastronomia · tarde · Hospital Modelo/.test(await celular.getByRole('main').innerText()), 'vê a própria turma e empresa');
  await celular.goto(B + '/aprendiz/enviar');
  await celular.getByText('Atestado médico').click();
  await celular.getByLabel('Primeiro dia').fill(dias(-1));
  await celular.getByLabel('Último dia').fill(dias(-1));
  // Foto diferente a cada rodada: o sistema recusa o mesmo arquivo duas vezes, e no site publicado a pessoa já existe
  const papel = await b.newPage();
  await papel.setContent(`<h1>Atestado fictício ${Date.now()}</h1><p>${Math.random()}</p>`);
  await celular.locator('input[name="arquivo-galeria"]').setInputFiles({ name: 'atestado.png', mimeType: 'image/png', buffer: await papel.screenshot() });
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

  // 4. Qualquer idade entra, com um aviso para conferir; só a data impossível é recusada
  const data = s.getByLabel('Data de nascimento');
  const salvarBotao = s.getByRole('button', { name: 'Salvar aprendiz' });
  await abrirFicha();
  await data.fill('2090-03-16');
  await salvarBotao.click();
  await s.getByText('essa data não é possível').waitFor();
  ok(true, 'data no futuro é recusada');
  await data.fill('2024-03-16');
  await salvarBotao.click();
  await s.getByText(/esta pessoa tem \d+ anos?\./).waitFor();
  ok(!/ok=/.test(s.url()), 'ano digitado errado (2024): avisa e pergunta, sem salvar');
  await s.screenshot({ path: tela('idade-aviso'), fullPage: true });
  await data.press('Enter');
  await s.waitForTimeout(1500);
  ok(!/ok=/.test(s.url()), 'a tecla Enter não confirma a idade sem querer');
  await s.getByText(/esta pessoa tem \d+ anos?\./).waitFor();
  await s.getByRole('button', { name: 'Corrigir a data' }).click();
  ok(await data.evaluate((e) => e === document.activeElement), '"Corrigir a data" leva ao campo');
  await data.fill('1985-03-16');
  await s.getByRole('button', { name: 'Sim, salvar assim' }).click();
  await s.getByText('Nascimento em 16/03/1985').waitFor();
  ok(!/ok=/.test(s.url()), 'confirmar uma data não vale para outra: pergunta de novo');
  await s.getByRole('button', { name: 'Sim, salvar assim' }).click();
  ok(await s.waitForURL('**?ok=**', { timeout: 10000 }).then(() => true, () => false), 'confirmada, qualquer idade é salva (1985)');
  await abrirFicha();
  await salvarBotao.click();
  ok(await s.waitForURL('**?ok=**', { timeout: 10000 }).then(() => true, () => false), 'data já conferida não pergunta de novo');
  ok(await entrar(await novoCelular(), '16031985'), 'e a pessoa entra no sistema');

  // Pela planilha: a mesma pessoa, com outra data
  await s.goto(B + '/equipe/cadastros/importar');
  await s.getByLabel('Planilha').setInputFiles({ name: 'idade.csv', mimeType: 'text/csv', buffer: Buffer.from(`Nome completo;CPF;Data de nascimento;Turma\n${NOME};${CPF};10/05/1960;Gastronomia · tarde\n`) });
  await s.getByRole('button', { name: 'Ver prévia' }).click();
  await s.getByText(/\d+ anos \(nascimento em 10\/05\/1960\): confira a data/).waitFor();
  ok(await s.getByText('1 pessoa tem idade fora de 14 a 24 anos.').isVisible(), 'a planilha avisa da idade na prévia');
  await s.screenshot({ path: tela('idade-planilha'), fullPage: true });
  await s.getByRole('button', { name: 'Importar 1 aprendiz' }).click();
  await s.getByText('Importação concluída').waitFor();
  ok(true, 'e importa mesmo assim');

  // Planilha de mais de 1 MB: o limite padrão do Next recusava, com um aviso que não dizia o motivo
  const linhas = Array.from({ length: 1500 }, () => `${NOME};${CPF};10/05/1960;Gastronomia · tarde;${'x'.repeat(1000)}`);
  await s.goto(B + '/equipe/cadastros/importar');
  await s.getByLabel('Planilha').setInputFiles({ name: 'grande.csv', mimeType: 'text/csv', buffer: Buffer.from(['Nome completo;CPF;Data de nascimento;Turma;Observação', ...linhas].join('\n')) });
  await s.getByRole('button', { name: 'Ver prévia' }).click();
  ok(await s.locator('table tbody tr').first().waitFor({ timeout: 20000 }).then(() => true, () => false), 'planilha de 1,5 MB abre a prévia');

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
