const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://localhost:3100';
const { B: _B, arq, tela, dias, emailsLog } = require('./comum');
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FALHA') + ' ' + msg); if (!cond) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const erros = [];
  // ===== Aprendiz: upload direto em 2 passos
  const cel = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const p = await cel.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(B + '/entrar');
  await p.getByLabel('CPF').fill('123.456.789-09');
  await p.getByLabel('Data de nascimento').fill('2008-05-10');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL('**/enviar');
  await p.getByText('Atestado médico').click();
  await p.locator('input[name="arquivo-galeria"]').setInputFiles([arq('foto-grande.jpg'), arq('foto2.jpg')]);
  await p.locator('li span.text-suave').nth(1).waitFor();
  await p.getByLabel(/Confirmo que o documento/).check();
  const pedidos = [];
  p.on('request', (r) => pedidos.push(`${r.method()} ${new URL(r.url()).pathname} ${r.postDataBuffer()?.length ?? 0}`));
  await p.getByRole('button', { name: 'Enviar para a secretaria' }).click();
  await p.waitForURL('**/comprovante/**');
  const envioId = p.url().split('/comprovante/')[1].split('?')[0];
  const protocolo = await p.locator('p.font-titulo').innerText();
  const envioReq = pedidos.find((x) => x.startsWith('POST /api/envios'));
  const puts = pedidos.filter((x) => /^PUT (\/api\/uploads\/|\/storage\/v1\/object\/upload\/sign\/)/.test(x));
  ok(puts.length === 2, 'dois arquivos subiram por PUT direto' + (puts[0]?.includes('/storage/') ? ' para o Storage' : ''));
  ok(envioReq && Number(envioReq.split(' ')[2]) < 2000, `envio final é um JSON pequeno (${envioReq?.split(' ')[2]} bytes)`);
  ok(/Arquivos\s*2/.test(await p.locator('article').innerText()), `comprovante ${protocolo} com 2 arquivos`);

  // segurança: id de upload inventado e reuso de upload
  const r1 = await p.request.post(B + '/api/envios', { data: { tipo_id: '00000000-0000-4000-8000-000000000000', data_inicio: dias(-1), data_fim: dias(-1), ciencia: true, uploads: ['00000000-0000-4000-8000-000000000001'] } });
  ok(r1.status() >= 400, `envio com upload falso recusado (${r1.status()})`);
  const r2 = await p.request.post(B + '/api/uploads', { data: { nome: 'x.exe', mime: 'application/x-msdownload', tamanho: 100 } });
  ok(r2.status() === 415, `tipo não aceito recusado já no pedido (${r2.status()})`);
  const anon = await b.newContext();
  const r3 = await anon.request.put(B + '/api/uploads/00000000-0000-4000-8000-000000000001', { data: Buffer.from('%PDF-1.4') });
  // 404 quando o Storage do Supabase está em uso: a rota local de envio fica desligada
  ok(r3.status() === 401 || (process.env.SUPABASE_URL && r3.status() === 404), `PUT sem sessão recusado (${r3.status()})`);

  // ===== Secretaria: pede correção -> e-mail
  const desk = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  const s = await desk.newPage();
  s.on('pageerror', (e) => erros.push(e.message));
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar' }).click();
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  await s.goto(B + '/equipe/envio/' + envioId);
  ok(await s.getByRole('button', { name: /Arquivo 2/ }).isVisible(), 'triagem mostra os 2 arquivos');
  await s.getByLabel('Depois de decidir, abrir o próximo da fila').uncheck();
  await s.getByRole('button', { name: 'Pedir correção' }).click();
  await s.getByRole('button', { name: /Não dá para ler/ }).click();
  await s.getByRole('button', { name: 'Pedir correção' }).click();
  await s.waitForURL('**/equipe/triagem');
  await s.waitForTimeout(800);
  const log = fs.readFileSync(emailsLog(), 'utf8').trim().split('\n').map(JSON.parse);
  ok(log.some((e) => e.assunto === `Documento recebido · ${protocolo}`), 'e-mail de comprovante registrado');
  ok(log.some((e) => e.assunto === `Correção pedida · ${protocolo}` && e.texto.includes('Não dá para ler')), 'e-mail de correção registrado com o motivo');
  ok(!log.some((e) => /atestado m[ée]dico/i.test(e.texto)), 'nenhum e-mail menciona o tipo do documento');

  // ===== Aprendiz reenvia
  await p.goto(B + `/aprendiz/enviar?corrigir=${envioId}`);
  await p.locator('input[name="arquivo-galeria"]').setInputFiles({ name: 'nova-foto.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% reenvio ' + Date.now()) });
  await p.locator('li span.text-suave').first().waitFor();
  await p.getByLabel(/Confirmo que o documento/).check();
  await p.getByRole('button', { name: 'Reenviar para a secretaria' }).click();
  await p.waitForURL('**/comprovante/**');
  ok((await p.locator('article').innerText()).includes('Aguardando análise'), 'reenvio voltou para análise');
  await s.goto(B + '/equipe/envio/' + envioId);
  ok(await s.getByRole('button', { name: /reenvio 1/ }).isVisible(), 'secretaria vê a versão reenviada primeiro');

  // Correção pedida dias depois: quem mandou no prazo continua no prazo (dados fictícios: 2º envio da Ana)
  await p.goto(B + '/aprendiz');
  await p.locator('div[role=alert]', { hasText: /ATS-\d{4}-000002/ }).getByRole('link', { name: 'Mandar o documento de novo' }).click();
  await p.waitForURL('**/enviar?corrigir=**');
  const idCorrecao = new URL(p.url()).searchParams.get('corrigir');
  const aviso48 = p.getByText('Já passaram mais de 48 horas');
  ok((await p.getByLabel('Primeiro dia').inputValue()) === dias(-5) && (await aviso48.count()) === 0, 'correção de quem mandou no prazo não avisa atraso');
  await p.getByLabel('Primeiro dia').fill(dias(-20));
  ok(await aviso48.isVisible(), 'trocar a data para antes do prazo volta a avisar');
  await p.getByLabel('Primeiro dia').fill(dias(-5));
  await p.locator('input[name="arquivo-galeria"]').setInputFiles({ name: 'correcao.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n% correcao ' + Date.now()) });
  await p.locator('li span.text-suave').first().waitFor();
  await p.getByLabel(/Confirmo que o documento/).check();
  await p.getByRole('button', { name: 'Reenviar para a secretaria' }).click();
  await p.waitForURL('**/comprovante/**');
  await s.goto(B + '/equipe/envio/' + idCorrecao);
  ok(await s.getByText('No prazo', { exact: true }).isVisible() && !(await s.getByText('Fora do prazo').count()), 'reenvio da correção continua no prazo do primeiro envio');

  // ===== Cadastros
  await s.goto(B + '/equipe/cadastros/empresas');
  await s.getByLabel('Nova empresa parceira').fill('Padaria Modelo');
  await s.getByRole('button', { name: 'Adicionar' }).click();
  await s.getByText('“Padaria Modelo” cadastrado.').waitFor();
  ok(true, 'empresa cadastrada');
  await s.goto(B + '/equipe/cadastros/turmas/nova');
  await s.getByLabel('Curso').selectOption({ label: 'Gastronomia' });
  await s.getByLabel('Empresa da turma').selectOption({ label: 'Padaria Modelo' });
  await s.getByLabel('Turno').selectOption('manha');
  ok((await s.getByLabel('Nome que aparece nas listas').inputValue()) === 'Gastronomia Padaria Modelo · manhã', 'nome da turma sugerido no padrão');
  await s.getByRole('button', { name: 'Salvar turma' }).click();
  await s.getByText('Turma criada.').waitFor();
  await s.goto(B + '/equipe/cadastros/aprendizes/novo');
  await s.getByLabel('Nome completo').fill('Carlos Novo Cadastro');
  await s.getByLabel('CPF').fill('123.456.789-09');
  await s.getByLabel('Data de nascimento').fill('2009-01-20');
  await s.getByRole('button', { name: 'Salvar aprendiz' }).click();
  ok((await s.locator('p[role=alert]').innerText()).includes('já é de Ana'), 'CPF repetido bloqueado no cadastro');
  ok((await s.getByLabel('Nome completo').inputValue()) === 'Carlos Novo Cadastro', 'campos continuam preenchidos depois do erro');
  await s.getByLabel('CPF').fill('529.982.247-25');
  await s.getByLabel('Turma').selectOption({ label: 'Gastronomia Padaria Modelo · manhã' });
  ok((await s.getByLabel('Empresa').inputValue()) !== '', 'empresa preenchida pela turma');
  await s.getByRole('button', { name: 'Salvar aprendiz' }).click();
  await s.getByText('Aprendiz cadastrado.').waitFor();
  ok(await s.getByText('Sem e-mail, não recebe os avisos.').isVisible() && !(await s.getByRole('link', { name: 'Abrir no WhatsApp' }).count()), 'sem e-mail e sem celular: avisa, e não oferece o WhatsApp');
  await s.getByRole('link', { name: 'Voltar para aprendizes' }).click();
  await s.waitForURL('**/cadastros/aprendizes');
  ok(await s.getByRole('link', { name: 'Carlos Novo Cadastro' }).isVisible(), 'aprendiz aparece na lista');
  await s.screenshot({ path: tela('cadastro-aprendizes', '7-cadastro-aprendizes.png') });

  // ===== Importação XLSX
  await s.goto(B + '/equipe/cadastros/importar');
  await s.getByLabel('Planilha').setInputFiles(arq('importar.xlsx'));
  await s.getByRole('button', { name: 'Ver prévia' }).click();
  await s.getByRole('button', { name: /Importar 2 aprendiz/ }).waitFor();
  const tabela = await s.locator('table').innerText();
  ok(tabela.includes('Joana Teste Importada') && /Novo/.test(tabela), 'linha nova reconhecida (CPF com zero à esquerda e turma escrita diferente)');
  ok(/Atualizar[\s\S]*e-mail/.test(tabela), 'aprendiz existente: muda só o e-mail');
  ok(tabela.includes('Turma “Turma que não existe” não cadastrada') && tabela.includes('CPF inválido'), 'erros apontados por linha');
  await s.screenshot({ path: tela('importar-previa', '8-importar-previa.png') });
  await s.getByRole('button', { name: /Importar 2 aprendiz/ }).click();
  await s.getByText('Importação concluída').waitFor();
  ok((await s.getByText(/1 novo e 1 atualizado/).count()) === 1, 'importação aplicada: 1 novo, 1 atualizado');
  await s.goto(B + '/equipe/cadastros/aprendizes?busca=Joana');
  ok(await s.locator('tbody td:visible', { hasText: /^Suporte TI 2 · tarde$/ }).isVisible(), 'aprendiz importada está na turma certa');

  // a importada consegue entrar
  const cel2 = await b.newContext();
  const j = await cel2.newPage();
  await j.goto(B + '/entrar');
  await j.getByLabel('CPF').fill(process.env.CPF1);
  await j.getByLabel('Data de nascimento').fill('2009-03-15');
  await j.getByRole('button', { name: 'Entrar' }).click();
  await j.waitForURL('**/enviar');
  ok(true, 'aprendiz importada entra com CPF + nascimento');

  ok(erros.length === 0, 'sem erros de JavaScript ' + (erros.length ? JSON.stringify(erros) : ''));
  await b.close();
})().catch((e) => { console.error('QUEBROU:', e.message.split('\n')[0]); process.exit(1); });
