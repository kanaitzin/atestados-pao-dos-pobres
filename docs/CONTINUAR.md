# Para continuar daqui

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

## Continuar no notebook
Precisa do Git e do Node 22 ou mais novo.

```bash
git clone https://github.com/kanaitzin/atestados-pao-dos-pobres.git
```

```bash
cd atestados-pao-dos-pobres
```

```bash
git switch menu-lateral-e-nomes
```

Depois, siga "Rodar localmente" no `README.md`.

## O que falta
- [x] Testes automáticos no GitHub (18/12/2026).
- [x] Olhar o menu no computador e no celular, inclusive com a janela estreita (18/12/2026, em 1366, 800, 390 e 320 px de largura; corrigidos a faixa que escondia o "Sair" e o aviso cortado no celular).
- [x] Baixar uma lista em cada formato, um ZIP e um PDF único, e conferir os nomes (18/12/2026, com e sem filtros; o tipo do documento deixou de sair cortado no meio da palavra).
- [x] Refazer as capturas em `docs/telas/` do painel (4, 5 e 7 a 12). As do celular (1, 2, 3 e 6) são do aprendiz e não mudaram.
- [x] Juntar a branch na `main` (18/12/2026; testes do GitHub passaram).

Antes de receber atestados de verdade, seguir `PUBLICAR.md`: contas da Fundação, e testar com contas reais o envio de e-mails (Resend) e o login com Google.
