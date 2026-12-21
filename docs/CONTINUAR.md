# Para continuar daqui

Anotado em 20/12/2026. O trabalho é dividido entre duas contas do Claude: **esta anotação é a passagem de bastão**.
Quem continuar deve ler esta página primeiro. A branch `documentos-nos-relatorios` foi juntada na `main` em 21/12/2026, com
autorização do usuário, e está no ar.

A branch `conexao-transaction-pooler` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
A branch `conexoes-fecham-sozinhas` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
A branch `relatorios-resistentes` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
A branch `pooler-automatico` foi juntada na `main` em 21/12/2026: o usuário deu permissão para testar e publicar as atualizações.
Trocar o `DATABASE_URL` na Vercel **não é mais necessário**: o sistema passa sozinho do Session pooler (5432) para o Transaction pooler (6543).

## Estado atual
- **`main` = site no ar:** https://atestados-pao-dos-pobres.vercel.app (demonstração, dados fictícios). A Vercel publica sozinha a cada push na `main`.
- **Testes:** todos passam na `main` (GitHub Actions: tipos, unidade, build, Postgres, navegador, primeiro dia, demonstração).
- **Branches antigas** (`menu-lateral-e-nomes`, `melhorias-privacidade`, `menu-compacto`, `documentos-nos-relatorios`, `conexao-transaction-pooler`, `conexoes-fecham-sozinhas`, `relatorios-resistentes`, `pooler-automatico`): já estão na `main`; podem ser apagadas.
- **Dependências novas** (desde 20/12/2026): `sharp` (fotos e miniaturas) e `@hyzyla/pdfium` (transforma páginas de PDF em imagem; WASM, precisa de **Node 22+**). O `next.config.ts` inclui o arquivo `pdfium.wasm` nas funções da Vercel.
- **Jeito de trabalhar combinado:** cada mudança numa branch nova → testes → push da branch → perguntar ao usuário antes de juntar na `main` (a `main` vai para o ar).

## Feito em 21/12/2026 (branch `pooler-automatico`, na `main` desde 21/12/2026)
- Com a mensagem nova de erro, a causa apareceu: `(EMAXCONNSESSION) max clients reached in session mode - max clients are limited to pool_size: 15`.
  O site no ar continuava no Session pooler, mesmo depois de o usuário trocar o `DATABASE_URL` na Vercel (a troca não chegou ao site).
- **Correção** (`src/lib/endereco-banco.ts`, usado em `db.ts`): endereço `*.pooler.supabase.com:5432` vira `:6543` ao conectar
  (mesmo servidor, outra porta), sem remontar o endereço (a senha fica como está). Desliga com `BANCO_MODO_SESSAO=true`.
  O sistema não usa nada que exija o modo sessão (só `pg_advisory_xact_lock`, que vale dentro da transação).

## Feito em 21/12/2026 (branch `relatorios-resistentes`, na `main` desde 21/12/2026)
- Teste de carga no site no ar (3 pessoas ao mesmo tempo, abrindo listas e baixando relatórios com documentos): o login e as listas
  aguentaram depois de `conexoes-fecham-sozinhas`, mas alguns relatórios com documentos deram erro 500 (intermitente; sozinhos, funcionam).
- **Banco** (`src/lib/nova-tentativa.ts`, usado por `query` e `transacao` em `db.ts`): quando falta vaga no pooler ou a conexão demora,
  tenta de novo até 4 vezes (pausas de 0,4 s, 0,8 s e 1,6 s). Só repete falhas ao conectar; uma transação que já começou nunca é repetida.
- **Storage:** a leitura de cada documento e o envio do arquivo pronto são repetidos até 3 vezes se falharem.
- **Relatórios:** se mesmo assim falhar, a tela mostra "Não foi possível preparar o arquivo agora. Espere alguns segundos e tente de novo",
  com o motivo técnico curto (e no log da função), em vez da tela genérica de erro. Isso também ajuda a achar a causa, sem acesso aos logs da Vercel.

## Feito em 21/12/2026 (branch `conexoes-fecham-sozinhas`, na `main` desde 21/12/2026)
- O site caiu de novo (login com "Algo deu errado") e voltou sozinho minutos depois: confirma vagas do banco esgotadas, não endereço errado.
- **Causa:** a Vercel congela a cópia do site logo depois de responder, e uma cópia congelada não fecha as conexões. Somadas, elas
  ocupavam as vagas do Session pooler por vários minutos.
- **Correção** (`src/lib/db.ts`): `attachDatabasePool` do pacote oficial `@vercel/functions` mantém a cópia acordada até fechar as
  conexões paradas, e elas fecham depois de 5 segundos sem uso. Testado imitando a Vercel: as conexões fecham sozinhas cerca de 10 segundos depois do último pedido.
  Fora da Vercel, nada muda. Fora de um pedido de verdade da Vercel, o pacote escreve "Pool release event triggered outside of request scope" no log: é esperado.
- A troca do `DATABASE_URL` para o Transaction pooler continua recomendada (as duas coisas se somam).

## Feito em 21/12/2026 (branch `conexao-transaction-pooler`, na `main` desde 21/12/2026)
- **Problema achado no site no ar:** depois de vários downloads pesados seguidos, o login e os relatórios responderam "Algo deu errado"
  por alguns minutos e depois voltaram sozinhos. Causa provável: o `DATABASE_URL` usa o **Session pooler** do Supabase (porta 5432), que
  tem poucas vagas no plano gratuito; cada cópia do site aberta pela Vercel segura as suas conexões. Sem acesso aos registros da Vercel, não deu para confirmar.
- **Correção:** `src/lib/db.ts` aceita o **Transaction pooler** (porta 6543), que divide poucas conexões entre muitas cópias. Nele, os
  comandos preparados ficam desligados (`prepare: false`), como o Supabase pede. O Session pooler continua funcionando.
- **Testado** com um PgBouncer em modo transação (3 vagas) na frente do Postgres de teste: todos os testes no navegador, nos modos
  normal e demonstração, passaram por ele.
- **Falta o usuário:** na Vercel, em Settings > Environment Variables, trocar o `DATABASE_URL` pelo endereço do Transaction pooler
  (Supabase, botão Connect; mesmo usuário e senha, porta 6543) e publicar de novo (Deployments > Redeploy).
- `docs/DEMONSTRACAO.md`, `docs/PUBLICAR.md` e `.env.example` agora indicam o Transaction pooler.

## Feito em 20/12/2026 (branch `documentos-nos-relatorios`, na `main` desde 21/12/2026)
Pedido do usuário: "o cerne do sistema é a documentação que os jovens enviam": ver o documento em todas as listas e mandar ao RH das empresas relatórios **com os documentos junto**.
1. **Olhinho em todas as listas:** miniatura (foto ou primeira página do PDF) com um olho; abre todos os arquivos do envio juntos, cada um com "Abrir em outra aba" e "Baixar".
2. **Baixar com os documentos** (no alto da lista e na seleção): **PDF completo** (relação, depois ficha e folha de cada aprendiz), **Word completo** e **Excel completo** (ZIP com o arquivo, a pasta `anexos/` e um LEIA-ME; links para abrir cada original). O ZIP por turma continua. "Só a lista" continua em Excel, Word e PDF.
3. **Ordens novas:** por empresa com nomes de A a Z e por empresa pela data, com um bloco por empresa na tela e nos documentos. Ordem "data" agora é pela data do atestado.
4. **Downloads grandes na Vercel** (limite de 4,5 MB por resposta): o arquivo vai para o bucket privado `exportacoes` do Supabase (criado sozinho) e baixa por link de 10 minutos; é apagado depois de 30 minutos.
5. **Demonstração:** os dados fictícios agora têm fotos (inclinadas, como foto de celular), frente e verso e PDFs, para a prévia parecer real.
6. **Junção com o trabalho da outra conta (menu lateral, nomes dos arquivos):** os relatórios usam os nomes de `nome-arquivo.ts` (ex.: `Atestados - Arquivo - novembro de 2026 - com documentos.pdf`). Achado e corrigido: a biblioteca do Supabase codificava duas vezes o nome do download ("Clínica" chegava como "Cl%C3%ADnica"); agora o nome vai no link pelo nosso código (`storage.ts`). Os testes no navegador usam idioma UTF-8 (sem isso, o Chromium troca nomes com acento por "download").
7. **Testes:** 41 de unidade; navegador nos modos local, Supabase simulado, Postgres e demonstração: tudo passou, acessibilidade sem problemas.

Para o site de demonstração mostrar as fotos fictícias novas, é preciso recomeçar os dados (`DEMONSTRACAO.md`, "Recomeçar do zero") depois de juntar na `main`.

## Feito em 18 e 19/12/2026
1. Menu lateral, nomes dos arquivos baixados e faixa de demonstração discreta (detalhes mais abaixo).
2. Conferência na tela (computador e celular) e correções: faixa que escondia o "Sair", aviso cortado no celular, tipo do documento cortado no nome dentro do ZIP.
3. Teste completo no site no ar: fluxo do aprendiz e da secretaria, cadastros, importação (só a prévia), acessibilidade (28 telas, 0 problemas), segurança e permissões. Tudo certo.
4. Privacidade: saiu a dica de mandar o atestado a uma IA (dado de saúde); nova página `/privacidade` (**rascunho**), com link no início, na entrada e no envio.
5. Menu compacto em notebooks (até 900 px de altura) e grupo Administração por último.

**Dados que os testes deixaram no site de demonstração:** envios ATS-2026-000131 a 000134 (aprendiz Ana), uma "Padaria Teste … (fictícia)" com turma, o aprendiz "Carlos Teste …", alguns documentos aceitos ou com correção pedida. Para zerar: `DEMONSTRACAO.md`, "Recomeçar do zero".

## O que falta
**Depende da Fundação (antes de receber atestados de verdade):**
- [ ] Preencher os colchetes de `/privacidade` (`src/app/privacidade/page.tsx`) e passar pela revisão do DPO; definir o prazo de retenção (`RETENCAO_MESES`).
- [ ] Contas da Fundação (Vercel, Supabase, Resend, Google Cloud) e seguir `PUBLICAR.md`.
- [ ] Testar com contas reais o e-mail (Resend) e o login com Google.
- [ ] Backup do banco: o Supabase gratuito não tem backup restaurável. Plano pago ou cópia automática.
- [ ] Alerta de erros em produção (ex.: um serviço de monitoramento).

**Próxima fase (código, precisa de decisões do usuário):**
- [ ] Lembrete por e-mail para quem não reenviou a correção (depois de quantos dias?).
- [ ] Relatório por mês e por empresa com totais (faltas, prazo de 48h). Já existe a ordem por empresa com blocos e total de dias por empresa.
- [ ] Visão do educador (só as faltas da própria turma, sem ver os atestados).
- [ ] Migrar o histórico de atestados antigos.

## Como continuar (outra conta ou outro computador)
Precisa do Git e do Node 22+.

```bash
git clone https://github.com/kanaitzin/atestados-pao-dos-pobres.git
```

```bash
cd atestados-pao-dos-pobres && npm install && cp .env.example .env.local
```

```bash
npm run dev
```

Testes: `npm test` (unidade) e `npm run build && npm run e2e` (navegador). Logins de teste no `README.md`.
Numa sessão do Claude na nuvem, para abrir o site no ar e o Supabase da demonstração, o ambiente precisa liberar
`atestados-pao-dos-pobres.vercel.app` e `gurjnwgnbnzonvaksfwa.supabase.co` (nesta conta foi criado o ambiente "atestados-pao-dos-pobres").

---

# Histórico: pedido de 18/12/2026 (menu lateral e nomes dos arquivos)
Anotado em 18/12/2026. As mudanças abaixo foram feitas na branch `menu-lateral-e-nomes` e **já estão na `main`** desde 18/12/2026.
Os testes automáticos do GitHub passaram (tipos, unidade, build, navegador e acessibilidade), e o visual foi conferido na tela em 18/12/2026.

## O que foi pedido
1. Tirar o "fictício" da barra de aviso.
2. Deixar tudo com cara mais profissional.
3. Pôr os menus na lateral.
4. Dar nomes melhores aos arquivos baixados: empresa, datas, períodos e cursos.

## O que foi feito

### Barra de aviso
- A faixa amarela virou uma faixa azul-clara discreta: "Ambiente de demonstração · Não envie documentos reais".
- Nas telas de entrada, "Ambiente de teste com dados fictícios" virou "Acesso de demonstração".
- O aviso só aparece com `DEMONSTRACAO=true`. No site de verdade, sem essa variável, ele some sozinho.
- A faixa fica presa no alto da tela, e o menu lateral começa logo abaixo dela. Antes, ela empurrava o menu e escondia o "Sair" em telas baixas.
- No celular estreito, a faixa diz "Demonstração · Não envie documentos reais", para o aviso não ser cortado.

Arquivos: `src/app/layout.tsx`, `src/app/entrar/page.tsx`, `src/app/equipe/entrar/page.tsx`.

### Menu lateral
- Menu azul-marinho à esquerda, com ícones, em grupos: Atestados, Cadastros, Comunicação e, por último, Administração (só para administradoras, o grupo menos usado).
- Em telas de até 900 px de altura (notebooks), o menu fica mais compacto: a secretaria vê tudo sem rolar a partir de 1280 × 720.
- As abas que ficavam no alto de Cadastros foram para o menu. Cada página de cadastro mostra o próprio título.
- A partir de 768 px de largura, fica fixo. No celular, abre pela esquerda com o botão **Menu** e fecha com o X, a tecla Esc ou um toque fora.

Arquivos, em `src/app/equipe/(painel)/`: `MenuLateral.tsx`, `secoes.ts`, `layout.tsx`, `cadastros/TituloCadastro.tsx` e `cadastros/layout.tsx`.
`NavPainel.tsx` e `cadastros/AbasCadastro.tsx` foram substituídos e apagados.

### Visual
- Botões e campos com cantos menos arredondados, linha abaixo do título das listas e cabeçalho da tabela com fundo.

### Nomes dos arquivos
| Download | Exemplo |
|---|---|
| Lista em Excel, Word ou PDF com filtros | `Atestados - Para retirar - Empresa X - Suporte em TI - novembro de 2026.xlsx` |
| Lista sem período escolhido | `Atestados - Arquivo - emitido em 18-12-2026.pdf` |
| ZIP ou PDF único | `Atestados - Empresa X - Suporte em TI - 12 documentos - 03-11-2026 a 20-11-2026.zip` |
| Cada documento dentro do ZIP | `Ana Souza - Atestado médico - Empresa X - 03-11-2026 a 05-11-2026 - ATS-2026-000012.pdf` |

- O ZIP e o PDF único só citam empresa, turma ou curso quando são iguais em todos os documentos marcados.
- Nomes longos são cortados entre palavras, sem "de" ou "da" soltos no fim ("Atestado de acompanhamento familiar" vira "Atestado de acompanhamento"), por causa do limite de 260 letras no caminho dos arquivos do Windows. O período nunca é cortado.

Arquivos: `src/lib/nome-arquivo.ts` (regras), `src/lib/nome-arquivo.test.ts` (testes), `src/app/api/equipe/planilha/route.ts`, `src/app/api/equipe/zip/route.ts` e `TabelaEnvios.tsx`.
