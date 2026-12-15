// Site de demonstração (DEMONSTRACAO=true, como na Vercel): banco vazio montado sozinho,
// bucket criado, aviso fixo e logins de teste na tela.
const { chromium } = require('playwright');
const { B, ok, fim, quebrou } = require('./comum');

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext()).newPage();
  await p.goto(B + '/entrar');
  ok(await p.getByRole('complementary', { name: 'Aviso de demonstração' }).isVisible(), 'aviso de demonstração no topo');
  ok((await p.getByText('123.456.789-09').count()) > 0, 'login de teste do aprendiz na tela');
  await p.goto(B + '/equipe/entrar');
  ok((await p.getByText('atestados2026').count()) > 0, 'login de teste da secretaria na tela');

  const st = await (await fetch('http://localhost:3300/_log')).json();
  const bucket = st.buckets.atestados;
  ok(bucket && bucket.public === false && bucket.file_size_limit === 5242880, 'bucket privado de 5MB criado sozinho');
  ok(st.objetos.length >= 100, `atestados fictícios no Storage (${st.objetos.length})`);
  await b.close();
  fim();
})().catch(quebrou);
