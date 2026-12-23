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
