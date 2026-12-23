// Pedidos à secretaria: o aprendiz pede, acompanha e cancela; a equipe responde; ninguém passa por cima de ninguém.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const { B, tela, ok, fim, quebrou, emailsLog } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const vigiar = (p) => { p.on('pageerror', (e) => erros.push(e.message)); p.on('response', (r) => { if (r.status() >= 500) erros.push(`${r.status()} ${r.url()}`); }); return p; };
  const celular = await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' });
  const a = vigiar(await celular.newPage());
  await a.goto(B + '/aprendiz/pedidos');
  ok(/\/entrar/.test(a.url()), 'sem entrar, a tela de pedidos não abre');
  await a.goto(B + '/entrar');
  await a.getByLabel('CPF').fill('123.456.789-09');
  await a.getByLabel('Data de nascimento').fill('2008-05-10');
  await a.getByRole('button', { name: 'Entrar', exact: true }).click();
  await a.waitForURL('**/aprendiz/**');
  await a.goto(B + '/aprendiz');
  await a.getByRole('link', { name: 'Pedidos à secretaria' }).click();
  await a.waitForURL('**/aprendiz/pedidos');
  ok(await a.getByText('Você ainda não fez nenhum pedido.').isVisible(), 'começa vazio: ninguém vê pedido de outra pessoa');

  const pedir = async (p, tipo, texto) => {
    await p.getByLabel('O que você precisa?').selectOption(tipo);
    if (texto !== undefined) await p.locator('#detalhe').fill(texto);
    await p.getByRole('button', { name: 'Enviar pedido' }).click();
  };
  await pedir(a, 'outro', '  ');
  await a.getByRole('main').getByRole('alert').getByText('Escreva para a secretaria').waitFor();
  ok((await a.getByLabel('O que você precisa?').inputValue()) === 'outro', 'pedido sem explicação é recusado, e a escolha continua na tela');
  const texto = 'Certificado <b>até quinta</b>\nObrigada!';
  await pedir(a, 'certificado', texto);
  await a.getByText('Pedido enviado!').waitFor();
  const cartao = a.locator('li', { hasText: 'até quinta' });
  ok((await cartao.innerText()).includes('<b>até quinta</b>') && (await cartao.getByText('Enviado', { exact: true }).isVisible()), 'o pedido entra na lista como "Enviado", com o texto como foi escrito');
  ok((await a.getByLabel('O que você precisa?').inputValue()) === '', 'o formulário volta vazio');
  await pedir(a, 'certificado', texto);
  await a.getByText('Você já fez esse pedido').waitFor();
  ok((await a.locator('main li').count()) === 1, 'pedido repetido não entra duas vezes');
  for (const n of [1, 2, 3, 4]) { await pedir(a, 'outro', `Pedido extra ${n}`); await a.locator('li', { hasText: `Pedido extra ${n}` }).waitFor(); }
  await pedir(a, 'outro', 'Pedido extra 5');
  await a.getByText('Você já tem 5 pedidos esperando').waitFor();
  ok((await a.locator('main li').count()) === 5, 'no máximo 5 pedidos esperando');
  await a.locator('li', { hasText: 'Pedido extra 4' }).getByRole('button', { name: /^Cancelar/ }).click();
  await a.locator('li', { hasText: 'Pedido extra 4' }).getByText('Cancelado', { exact: true }).waitFor();
  ok(true, 'o aprendiz cancela um pedido que ainda não foi visto');

  // Secretaria, em duas janelas
  const mesa = await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'pt-BR' });
  const s = vigiar(await mesa.newPage());
  await s.goto(B + '/equipe/pedidos');
  ok(/\/equipe\/entrar/.test(s.url()), 'sem login da equipe, a lista de pedidos não abre');
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar', exact: true }).click();
  await s.waitForURL('**/equipe/hoje');
  await s.goto(B + '/equipe/triagem');
  const item = s.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /^Pedidos/ });
  const novos = Number((await item.innerText()).match(/\d+/)[0]);
  await item.click();
  await s.waitForURL('**/equipe/pedidos');
  ok(novos >= 7 && (await s.locator('main li:has(form)').count()) === novos, `o menu mostra quantos pedidos novos há, com os 3 de exemplo (${novos})`);
  await s.screenshot({ path: tela('pedidos-equipe'), fullPage: true });
  const outra = vigiar(await mesa.newPage());
  await outra.goto(B + '/equipe/pedidos');
  const doAluno = (p, t) => p.locator('main li', { hasText: t });
  ok(!(await doAluno(s, 'Pedido extra 4').count()), 'o cancelado não aparece entre os novos');
  await doAluno(s, 'até quinta').getByRole('button', { name: 'Está pronto' }).click();
  await doAluno(s, 'até quinta').getByRole('alert').getByText('Escreva como receber').waitFor();
  ok(true, '"Está pronto" sem dizer como receber é recusado');
  await doAluno(s, 'até quinta').getByRole('textbox').fill('Estamos imprimindo.');
  await doAluno(s, 'até quinta').getByRole('button', { name: 'Estamos fazendo' }).click();
  await s.getByText('já vê que o pedido está em andamento').waitFor();
  ok(Number((await item.innerText()).match(/\d+/)[0]) === novos - 1, 'o número do menu diminui na hora');
  await doAluno(outra, 'até quinta').getByRole('textbox').fill('Não temos.');
  await doAluno(outra, 'até quinta').getByRole('button', { name: 'Não foi possível' }).click();
  await doAluno(outra, 'até quinta').getByRole('alert').getByText('Este pedido mudou').waitFor();
  ok((await doAluno(outra, 'até quinta').getByRole('textbox').inputValue()) === 'Não temos.', 'duas pessoas no mesmo pedido: a segunda é avisada e não perde o que escreveu');

  // A tela do aprendiz ainda mostra "Cancelar", mas a secretaria já começou
  await a.locator('li', { hasText: 'até quinta' }).getByRole('button', { name: /^Cancelar/ }).click();
  await a.locator('li', { hasText: 'até quinta' }).getByText('Em andamento', { exact: true }).waitFor();
  ok(await a.getByText('Estamos imprimindo.').isVisible(), 'não dá para cancelar o que já está em andamento; a tela mostra a resposta');

  await s.goto(B + '/equipe/pedidos?ver=andamento');
  await doAluno(s, 'até quinta').getByRole('textbox').fill('Pode buscar na secretaria.');
  await doAluno(s, 'até quinta').getByRole('button', { name: 'Está pronto' }).click();
  await s.getByText('Resposta enviada.').waitFor();
  let emails = [];
  for (let i = 0; i < 20 && !emails.length; i++) {
    await s.waitForTimeout(250);
    emails = (fs.existsSync(emailsLog()) ? fs.readFileSync(emailsLog(), 'utf8') : '').split('\n').filter((l) => l.includes('respondeu seu pedido'));
  }
  // Na demonstração publicada não há arquivo de e-mails; aqui, sempre há
  ok(emails.length === 1 && !/buscar|quinta|certificado/i.test(emails[0]), 'um e-mail só, quando fica pronto, sem o texto do pedido nem da resposta');
  await a.goto(B + '/aprendiz');
  ok(await a.getByText('A secretaria atualizou seu pedido').isVisible(), 'a resposta aparece como aviso na tela inicial do aprendiz');
  await a.screenshot({ path: tela('pedidos-aviso'), fullPage: true });
  await a.getByRole('link', { name: 'Ver o que mudou' }).click();
  await a.getByText('Pode buscar na secretaria.').waitFor();
  ok((await a.locator('main li').first().innerText()).includes('Pode buscar'), 'a resposta nova vem primeiro na lista');
  await a.screenshot({ path: tela('pedidos-aprendiz'), fullPage: true });
  let sumiu = false;
  for (let i = 0; i < 10 && !sumiu; i++) { await a.goto(B + '/aprendiz'); sumiu = !(await a.getByText('A secretaria atualizou').count()); }
  ok(sumiu, 'depois de lida, o aviso some');
  await s.goto(B + '/equipe/pedidos?ver=concluidos');
  ok(await doAluno(s, 'até quinta').getByText('O aprendiz já viu').isVisible(), 'a secretaria vê que a resposta foi lida');
  await s.screenshot({ path: tela('pedidos-concluidos'), fullPage: true });
  await doAluno(s, 'até quinta').getByRole('button', { name: /^Reabrir/ }).click();
  await s.waitForURL('**ver=andamento**');
  ok((await doAluno(s, 'até quinta').getByRole('textbox').inputValue()) === 'Pode buscar na secretaria.', 'reabrir devolve o pedido com a resposta para corrigir');

  // Documento junto com a resposta
  const doc = doAluno(s, 'até quinta');
  const arquivo = doc.getByLabel(/^(Anexar documento|Trocar o documento)/);
  await arquivo.setInputFiles({ name: 'grande.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(4.2 * 1024 * 1024, '%PDF-1.4 ') });
  ok(await doc.getByText('O documento passa de 4 MB.').isVisible(), 'arquivo grande demais é avisado antes de mandar');
  await arquivo.setInputFiles({ name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('isto não é um PDF') });
  await doc.getByRole('textbox').fill('');
  await doc.getByRole('button', { name: 'Está pronto' }).click();
  await doc.getByRole('alert').getByText('precisa ser PDF, JPG ou PNG').waitFor();
  ok(true, 'arquivo que só tem o nome de PDF é recusado');
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n% certificado fictício\n'), Buffer.alloc(3.5 * 1024 * 1024, 'x')]);
  await arquivo.setInputFiles({ name: 'Certificado: Ana "2026".pdf', mimeType: 'application/pdf', buffer: pdf });
  await doc.getByRole('button', { name: 'Está pronto' }).click();
  await s.getByText('Resposta enviada.').waitFor();
  ok(true, 'com o documento (3,5 MB), a mensagem é opcional');
  await a.goto(B + '/aprendiz/pedidos');
  const doLado = a.locator('main li', { hasText: 'até quinta' });
  const [descida] = await Promise.all([a.waitForEvent('download'), doLado.getByRole('button', { name: /^Baixar documento/ }).click()]);
  ok(descida.suggestedFilename() === 'Certificado Ana 2026.pdf' && fs.readFileSync(await descida.path()).equals(pdf), `o aprendiz baixa o mesmo arquivo (${descida.suggestedFilename()})`);
  await a.screenshot({ path: tela('pedidos-anexo-aluno'), fullPage: true });
  await s.goto(B + '/equipe/pedidos?ver=concluidos');
  const caminho = await doc.getByRole('link', { name: 'Certificado Ana 2026.pdf' }).getAttribute('href');
  const alheio = await b.newContext({ locale: 'pt-BR' });
  ok((await alheio.request.get(B + caminho)).status() === 401, 'sem entrar, o documento não abre');
  const outroPedido = await s.goto(B + '/equipe/pedidos').then(() => doAluno(s, 'segunda via da carteirinha').locator('input[name=id]').inputValue());
  ok((await a.request.get(`${B}/api/pedidos/${outroPedido}/anexo`)).status() === 404 && (await a.request.get(`${B}/api/pedidos/x/anexo`)).status() === 404, 'pedido de outra pessoa, ou inventado, não entrega nada');
  // Outra pessoa: um aprendiz de verdade no sistema, com o endereço certo do documento
  await s.goto(B + '/equipe/cadastros/aprendizes?busca=Beatriz');
  const [cpf, nasc] = (await s.locator('tbody tr').first().locator('td').allInnerTexts()).slice(1, 3);
  const b2 = await (await b.newContext({ ...devices['iPhone 14'], locale: 'pt-BR' })).newPage();
  await b2.goto(B + '/entrar');
  await b2.getByLabel('CPF').fill(cpf);
  await b2.getByLabel('Data de nascimento').pressSequentially(nasc.replace(/\D/g, ''));
  await b2.getByRole('button', { name: 'Entrar', exact: true }).click();
  await b2.waitForURL('**/aprendiz/**');
  ok((await b2.request.get(B + caminho)).status() === 404, 'outro aprendiz não baixa, nem com o endereço certo');
  // Anexou errado: reabrir esconde na hora, e tirar apaga
  await s.goto(B + '/equipe/pedidos?ver=concluidos');
  await doc.getByRole('button', { name: /^Reabrir/ }).click();
  await s.waitForURL('**ver=andamento**');
  ok((await a.request.get(B + caminho)).status() === 404, 'reaberto, o aprendiz já não baixa o documento');
  await s.screenshot({ path: tela('pedidos-anexo-equipe'), fullPage: true });
  await doc.getByLabel('Tirar este documento da resposta').check();
  await doc.getByRole('textbox').fill('Pode buscar na secretaria.');
  await doc.getByRole('button', { name: 'Está pronto' }).click();
  await s.getByText('Resposta enviada.').waitFor();
  ok((await s.request.get(B + caminho)).status() === 404, 'tirado, nem a secretaria baixa mais');

  // Atalhos entre as telas
  await a.goto(B + '/aprendiz/declaracao');
  await a.getByRole('link', { name: 'Pedir comparecimento' }).click();
  await a.waitForURL('**tipo=comparecimento');
  ok((await a.getByLabel('O que você precisa?').inputValue()) === 'comparecimento', '"Pedir comparecimento" já abre com o tipo escolhido');
  await a.locator('li', { hasText: 'Pedido extra 1' }).getByRole('button', { name: /^Cancelar/ }).click();
  await a.locator('li', { hasText: 'Pedido extra 1' }).getByText('Cancelado', { exact: true }).waitFor();
  await pedir(a, 'comparecimento', 'Reunião de 10/12, às 14h');
  await a.locator('li', { hasText: 'Reunião de 10/12' }).waitFor();
  await s.goto(B + '/equipe/pedidos');
  await doAluno(s, 'Reunião de 10/12').getByRole('link', { name: 'emitir na ficha' }).click();
  await s.waitForURL(/aprendizes\/[0-9a-f-]{36}#declaracoes/);
  ok(await s.getByRole('button', { name: 'Baixar comparecimento (PDF)' }).isVisible(), 'do pedido de comparecimento, a secretaria vai direto para a ficha');
  for (const ruim of ['?ver=toString', '?ver=novos&ver=x', '?ok=__proto__']) {
    if ((await s.goto(B + '/equipe/pedidos' + ruim)).status() !== 200) ok(false, `endereço estranho derrubou: ${ruim}`);
  }
  ok((await a.goto(B + '/aprendiz/pedidos?tipo=constructor')).status() === 200, 'endereço inventado não derruba');

  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
