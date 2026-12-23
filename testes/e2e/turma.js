// Vários aprendizes de uma turma de uma vez: mudar de turma, desativar e reativar. No fim, tudo volta como estava.
const { chromium } = require('playwright');
const { B, tela, ok, fim, quebrou } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const erros = [];
  const vigiar = (p) => { p.on('pageerror', (e) => erros.push(e.message)); p.on('response', (r) => { if (r.status() >= 500) erros.push(`${r.status()} ${r.url()}`); }); return p; };
  const mesa = await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'pt-BR' });
  const s = vigiar(await mesa.newPage());
  await s.goto(B + '/equipe/entrar');
  await s.getByLabel('E-mail').fill('secretaria@exemplo.org');
  await s.getByLabel('Senha').fill('atestados2026');
  await s.getByRole('button', { name: 'Entrar', exact: true }).click();
  await s.waitForURL('**/equipe/hoje');

  // Uma turma ativa com pelo menos 4 aprendizes, e outra para onde mudar
  await s.goto(B + '/equipe/cadastros/turmas');
  const linhas = await s.locator('tbody tr').evaluateAll((trs) => trs.filter((t) => !t.textContent.includes('encerrada')).map((t) => ({ nome: t.querySelector('a').textContent, href: t.querySelector('a').getAttribute('href'), n: Number(t.lastElementChild.textContent) })));
  const origem = linhas.find((l) => l.n >= 4), destino = linhas.find((l) => l !== origem && l.n >= 1);
  const ficha = B + origem.href;
  await s.goto(ficha);
  const secao = s.getByRole('region', { name: 'Aprendizes desta turma' });
  const caixas = secao.locator('input[name=aprendiz]');
  const nomes = await secao.locator('li label').allInnerTexts();
  ok(nomes.length === origem.n && (await secao.getByRole('button', { name: 'Desativar' }).isDisabled()), `a ficha da turma lista os aprendizes (${origem.n}); sem marcar ninguém, os botões ficam apagados`);
  await caixas.first().focus();
  await s.keyboard.press('Enter');
  ok(!(await secao.getByRole('alert').count()), 'Enter numa caixa não envia nada');

  await secao.getByLabel(/^Marcar todos/).check();
  ok((await secao.locator('input[name=aprendiz]:checked').count()) === origem.n, 'marcar todos marca todos');
  await secao.getByLabel(/^Marcar todos/).uncheck();
  await caixas.nth(0).check();
  await caixas.nth(1).check();
  const outra = vigiar(await mesa.newPage());
  await outra.goto(ficha);
  await secao.getByLabel('Nova turma').selectOption({ label: destino.nome });
  await secao.getByRole('button', { name: 'Mudar de turma' }).click();
  await secao.getByText(`Mudar 2 aprendizes para ${destino.nome}?`).waitFor();
  await s.screenshot({ path: tela('turma-grupo'), fullPage: true });
  await secao.getByRole('button', { name: 'Cancelar' }).click();
  ok((await caixas.count()) === origem.n && !(await secao.getByRole('alert').count()), 'pede confirmação, e cancelar não muda nada');
  await secao.getByRole('button', { name: 'Mudar de turma' }).click();
  await secao.getByRole('button', { name: 'Sim, mudar' }).click();
  await s.getByText(`2 aprendizes agora na turma ${destino.nome}.`).waitFor();
  ok((await caixas.count()) === origem.n - 2 && !(await secao.locator('input:checked').count()), 'os dois saem da lista, e nada fica marcado');

  // A outra janela ainda mostra os que já saíram
  const secao2 = outra.getByRole('region', { name: 'Aprendizes desta turma' });
  await secao2.locator('input[name=aprendiz]').nth(0).check();
  await secao2.locator('input[name=aprendiz]').nth(2).check();
  await secao2.getByRole('button', { name: 'Desativar' }).click();
  await secao2.getByRole('button', { name: 'Sim, desativar' }).click();
  await secao2.getByRole('alert').getByText('A lista mudou').waitFor();
  await s.goto(ficha);
  ok((await caixas.count()) === origem.n - 2, 'com a lista antiga na tela, ninguém é desativado');

  // Volta
  await s.goto(B + destino.href);
  for (const nome of nomes.slice(0, 2)) await secao.getByLabel(nome, { exact: true }).check();
  await secao.getByLabel('Nova turma').selectOption({ label: origem.nome });
  await secao.getByRole('button', { name: 'Mudar de turma' }).click();
  await secao.getByRole('button', { name: 'Sim, mudar' }).click();
  await s.getByText(`2 aprendizes agora na turma ${origem.nome}.`).waitFor();

  await s.goto(ficha);
  await secao.getByLabel(nomes[2], { exact: true }).check();
  await secao.getByRole('button', { name: 'Desativar' }).click();
  await secao.getByText('Desativar 1 aprendiz?').waitFor();
  await secao.getByRole('button', { name: 'Sim, desativar' }).click();
  await s.getByText('1 aprendiz desativado.').waitFor();
  await secao.getByText(/^Inativos \(/).click();
  const inativo = secao.locator('details').getByLabel(nomes[2], { exact: true });
  ok(await inativo.isVisible(), 'quem foi desativado vai para "Inativos"');
  await inativo.check();
  await secao.locator('details').getByRole('button', { name: 'Reativar' }).click();
  await s.getByText('1 aprendiz reativado.').waitFor();
  ok((await secao.locator('form').first().locator('li label').allInnerTexts()).join() === nomes.join(), 'reativar devolve para a lista: a turma está como no começo');

  await secao.getByRole('link', { name: `Abrir a ficha de ${nomes[0]}` }).click();
  await s.waitForURL('**/cadastros/aprendizes/**');
  const auditoria = await s.locator('main').innerText();
  ok(auditoria.includes(destino.nome) && auditoria.includes(origem.nome), 'a mudança de turma aparece no histórico da pessoa');

  // Máscaras do cadastro
  await s.goto(B + '/equipe/cadastros/aprendizes/novo');
  await s.getByLabel('CPF').pressSequentially('12345678909');
  await s.getByLabel('Telefone (opcional)').pressSequentially('51999998888');
  ok((await s.getByLabel('CPF').inputValue()) === '123.456.789-09' && (await s.getByLabel('Telefone (opcional)').inputValue()) === '(51) 99999-8888', 'CPF e telefone ganham os pontos sozinhos');

  const celular = vigiar(await (await b.newContext({ viewport: { width: 360, height: 740 }, locale: 'pt-BR', storageState: await mesa.storageState() })).newPage());
  await celular.goto(ficha);
  ok(await celular.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no celular, a ficha cabe na largura');
  await celular.screenshot({ path: tela('turma-grupo-celular'), fullPage: true });
  ok(erros.length === 0, 'sem erros' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  fim();
})().catch(quebrou);
