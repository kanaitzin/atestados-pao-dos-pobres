# Para continuar daqui

Anotado em 19/12/2026. O trabalho é dividido entre duas contas do Claude: **esta anotação é a passagem de bastão**.
Quem continuar deve ler esta página primeiro. Tudo está na `main`, e o site no ar já tem a última versão.

## Estado atual
- **`main` = site no ar:** https://atestados-pao-dos-pobres.vercel.app (demonstração, dados fictícios). A Vercel publica sozinha a cada push na `main`.
- **Testes:** todos passam na `main` (GitHub Actions: tipos, unidade, build, Postgres, navegador, primeiro dia, demonstração).
- **Branches antigas** (`menu-lateral-e-nomes`, `melhorias-privacidade`, `menu-compacto`): já estão na `main`; podem ser apagadas.
- **Jeito de trabalhar combinado:** cada mudança numa branch nova → testes → push da branch → perguntar ao usuário antes de juntar na `main` (a `main` vai para o ar).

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
- [ ] Relatório por mês e por empresa (faltas, prazo de 48h).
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
