# Para continuar daqui

Anotado em 23/12/2026. O trabalho é dividido entre duas contas do Claude: **esta anotação é a passagem de bastão**.
Quem continuar deve ler esta página primeiro. A branch `documentos-nos-relatorios` foi juntada na `main` em 21/12/2026, com
autorização do usuário, e está no ar.

A branch `conexao-transaction-pooler` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
A branch `conexoes-fecham-sozinhas` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
A branch `relatorios-resistentes` também foi juntada na `main` em 21/12/2026, com autorização do usuário.
Depois, com a permissão do usuário para testar e publicar: `pooler-automatico` (publicada e **desfeita**, derrubou o login),
`diagnostico-banco`, `diagnostico-conexoes`, `uma-conexao-por-copia` e `recomecar-demonstracao` (pedido do usuário).

**Não trocar o `DATABASE_URL` para a porta 6543 por enquanto:** pelo Transaction pooler, a conexão trava (veja "Feito em 21/12/2026, à tarde").
O site fica no Session pooler (5432), que é o que está configurado na Vercel.

## Estado atual
- **`main` = site no ar:** https://atestados-pao-dos-pobres.vercel.app (demonstração, dados fictícios). A Vercel publica sozinha a cada push na `main`.
- **Testes:** todos passam na `main` (GitHub Actions: tipos, unidade, build, Postgres, navegador, primeiro dia, demonstração).
- **Branches antigas** (`menu-lateral-e-nomes`, `melhorias-privacidade`, `menu-compacto`, `documentos-nos-relatorios`, `conexao-transaction-pooler`, `conexoes-fecham-sozinhas`, `relatorios-resistentes`, `pooler-automatico`, `diagnostico-banco`, `diagnostico-conexoes`, `relatorio-mensal`, `nomes-das-etapas`, `prazo-da-correcao`, `telas-de-erro`, `aparencia`): já estão na `main`; podem ser apagadas.
- **Dependências novas** (desde 20/12/2026): `sharp` (fotos e miniaturas) e `@hyzyla/pdfium` (transforma páginas de PDF em imagem; WASM, precisa de **Node 22+**). O `next.config.ts` inclui o arquivo `pdfium.wasm` nas funções da Vercel.
- **Jeito de trabalhar combinado:** cada mudança numa branch nova → testes → push da branch → perguntar ao usuário antes de juntar na `main` (a `main` vai para o ar).

## Feito em 22/12/2026 (branch `azul-da-logo`, na `main` desde 23/12/2026, com autorização do usuário)
Pedido do usuário: usar aqui a mesma cor padrão que ele escolheu no sistema da Aprendizagem (`kanaitzin/aprendizagem-pao-dos-pobres`), para um dia juntar os dois.
- **"Pão dos Pobres" (padrão):** o menu, o topo e a entrada passam do degradê azul-marinho para o azul vivo da logo (`#005993`), com fundo quase branco. O item aberto do menu fica azul-marinho e o que espera a secretaria, em amarelo.
- As outras 12 cores não mudaram: já são as mesmas nos dois sistemas. **Mudou uma cor aqui, mude lá também** (`src/app/temas.css` nos dois).
- Relatórios, e-mails, cartaz e impressão continuam como estavam.
- A barra do navegador no celular usa a cor do alto da tela, em todas as cores (antes era um tom mais escuro).

## Feito em 23/12/2026 (branch `turma-em-grupo`, na `main` desde 23/12/2026, com autorização do usuário)
- **Vários aprendizes de uma vez**, na ficha da turma (Cadastros › Turmas): mudar de turma, desativar e reativar. Pensado para a virada do ano. Pede confirmação e avisa se há documento por conferir ou corrigir.
- Ou muda todos, ou nenhum: se outra pessoa mexeu na turma antes, nada é gravado. Cada aprendiz fica na auditoria, e a turma anterior fica no histórico. Regras em `mudarEmGrupo` (`src/lib/cadastros.ts`), com testes em `cadastros.test.ts` e `testes/e2e/turma.js`. Sem mudança no banco.
- Se a nova turma é de uma empresa só, a empresa muda junto, como já era no cadastro e na planilha.
- **CPF e telefone** ganham os pontos sozinhos enquanto a secretaria digita no cadastro.

## Feito em 23/12/2026 (branch `anexo-pedidos`, na `main` desde 23/12/2026, com autorização do usuário)
- **Documento na resposta dos pedidos:** a secretaria anexa um PDF ou foto (até 4 MB), e o aprendiz baixa em "Pedidos à secretaria". Com o documento, a mensagem é opcional.
- O aprendiz só baixa com o pedido concluído. **Reabrir** já esconde o documento, e aí dá para trocar ou tirar. Só quem pediu e a equipe abrem; cada abertura fica em `log_acesso`.
- **Limpeza:** o arquivo passa por `uploads`, então o que sobrar sai na limpeza diária. No expurgo, sai no mesmo prazo do texto do pedido.
- **Onde fica:** `src/lib/anexo-pedido.ts`, `/api/pedidos/[id]/anexo` e a migration `0010`. No lançamento, rodar a `0010`.
- **Defeito antigo corrigido:** importar planilha de mais de 1 MB falhava, pelo limite padrão do Next. Agora vai até 4 MB (`bodySizeLimit` em `next.config.ts`; a Vercel aceita 4,5 MB).

## Feito em 23/12/2026 (branch `tela-hoje`, na `main` desde 23/12/2026, com autorização do usuário)
- **Tela Hoje** (`/equipe/hoje`), a primeira depois de entrar: conferir documentos, mandar às empresas, responder pedidos, assinar (só para quem assina), correções paradas há 3 dias ou mais e quem está afastado hoje. Mostra os três mais antigos de cada fila e há quantos dias esperam. Dados em `src/lib/hoje.ts`, testes em `hoje.test.ts` e `testes/e2e/hoje.js`. Sem mudança no banco.
- A espera conta do último passo: do envio ou reenvio na Triagem, do aceite em Aceitos.
- **Menu:** "Com o aprendiz" não quebra mais em duas linhas, e o menu da secretaria cabe inteiro em 1366 × 720.
- **Entrada do aluno:** "Quem está enviando?" virou "Entre com seus dados", porque ele também entra para declarações e pedidos.

## Feito em 22/12/2026 (branch `lembrete-correcao`, na `main` desde 22/12/2026, com autorização do usuário)

- **Lembrete da correção:** um e-mail, 2 dias depois do pedido (decisão do usuário), às 10h, pela rotina `/api/cron/lembretes` (`vercel.json`). Regra em `src/lib/lembretes.ts`, com testes num Postgres em memória. Fica no histórico do envio e na lista "Com o aprendiz". Sem mudança no banco (evento `lembrete`).
- Sem `RESEND_API_KEY` na Vercel (site de demonstração de hoje), nada é enviado nem registrado.
- **Defeito antigo corrigido:** o botão "Corrigir agora" dos e-mails levava, depois do login, ao formulário em branco, e o aprendiz mandava um envio novo em vez da correção. Agora o link é `/entrar?corrigir=<id>` e leva à correção certa. Se ela já foi feita, abre "Meus envios".
- Quem não tem e-mail aparece marcado na lista "Com o aprendiz".

## Feito em 22/12/2026 (branch `boas-vindas`, na `main` desde 22/12/2026, com autorização do usuário)
- **Mensagem de boas-vindas:** depois de cadastrar, a secretaria cai na ficha da pessoa (antes voltava para a lista), com um texto pronto para copiar ou abrir no WhatsApp. Nas outras visitas fica recolhida, e serve para quem veio pela planilha.
- O texto não leva CPF, nascimento nem turma, porque sai do sistema. O sistema não manda nada sozinho: o botão só abre o WhatsApp de quem está usando. Texto e regras em `src/lib/boas-vindas.ts`.
- O aviso de cadastro também diz quando faltou a turma ou o e-mail.

## Feito em 22/12/2026 (branch `idade`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: permitir cadastrar qualquer idade, só com um alerta. Há uma turma que aceita qualquer idade, e não só para pessoas com deficiência.
- Fora de 14 a 24 anos, o cadastro mostra a idade e pergunta se a data está certa: "Sim, salvar assim" ou "Corrigir a data". Data já conferida não pergunta de novo.
- Na planilha, a prévia marca as idades para conferir e deixa importar.
- Publicar: o estado `success` do commit na Vercel pode ser o da prévia da branch, que tem o mesmo commit. Confira algo da versão nova no site antes de testar.
- Só é recusada a data impossível: no futuro ou de mais de 120 anos. Regras em `idadeParaConferir` e `nascimentoPossivel` (`src/lib/regras.ts`).

## Feito em 22/12/2026 (branch `assinatura`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: assinatura eletrônica da coordenadora da aprendizagem, Lisiane Botelho, nas declarações; e conferir se o cadastro de alunos novos funciona.
- **Assinatura eletrônica:** o aprendiz ou a secretaria toca em "Pedir assinatura" numa folha já feita. Quem foi autorizado vê o menu Assinaturas, confere e assina com o próprio login. A folha, com o mesmo código, passa a sair com nome, cargo, data e hora; `/conferir` mostra quem assinou. Fica na auditoria.
- **Quem assina:** a administradora preenche "Assina declarações como" (o cargo) em Cadastros › Equipe. O nome vem do cadastro da pessoa. Ninguém assina por outra pessoa, e o sistema não carimba sozinho.
- **Sem assinatura eletrônica:** a folha traz a linha para assinar à mão, com "Lisiane Botelho, Coordenadora da Aprendizagem" (`RESPONSAVEL`, em `src/lib/declaracao.ts`).
- **Na demonstração** quem assina é a "Administradora (demonstração)" (`admin@exemplo.org`), de propósito: os logins são públicos e ninguém pode assinar com o nome de uma pessoa de verdade.
- **Tipo de assinatura:** é a eletrônica simples (Lei 14.063/2020), pelo login. Não é gov.br nem certificado ICP-Brasil. A Fundação precisa confirmar se basta.
- **Cadastro de aluno novo:** testado do começo ao fim, aqui e no site no ar (`testes/e2e/aluno-novo.js`). Corrigido: quem nasceu antes de 1990 era recusado e, na planilha, uma pessoa assim derrubava a importação inteira. A regra de idade atual está na seção acima.
- **No lançamento:** rodar a `0009`, cadastrar a coordenadora na Equipe com o e-mail dela e preencher o cargo.

## Feito em 22/12/2026 (branch `pedidos`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: "Fazer tela de pedidos", para o que o sistema ainda não gera sozinho.
- **Aprendiz** ("Pedidos à secretaria"): escolhe o tipo, explica e acompanha. Pode cancelar enquanto está "Enviado". Até 5 esperando ao mesmo tempo. A resposta aparece como aviso em "Meus envios" até ser lida.
- **Secretaria** (menu Comunicação › Pedidos, com o número de novos): responde "Estamos fazendo", "Está pronto" ou "Não foi possível". As duas últimas exigem mensagem. Dá para reabrir. Se duas pessoas mexem no mesmo pedido, a segunda é avisada.
- **E-mail** quando fica pronto ou não é possível, sem o texto do pedido nem da resposta.
- **Onde fica:** regras e tipos em `src/lib/pedidos.ts`, banco em `pedidos-servidor.ts`, migration `0008`, teste `testes/e2e/pedidos.js`. O expurgo apaga o texto dos pedidos concluídos no mesmo prazo dos atestados.
- **Cuidado:** `semearHorarios` e `semearPedidos` rodam no site publicado, ao abrir o banco. Se falharem, o site não abre; `src/lib/seed.test.ts` confere as duas.
- **Documento na resposta:** veja a branch `anexo-pedidos`, acima.

## Feito em 22/12/2026 (branch `mais-declaracoes`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: "Fazer os dois" (comparecimento e faltas justificadas).
- **Comparecimento:** só a equipe emite, na ficha do aprendiz (dia, chegada, saída e atividade). Depois aparece em "Minhas declarações" para o aprendiz baixar. Dia futuro é recusado.
- **Faltas justificadas:** o aprendiz ou a equipe escolhe o período. Entram só os documentos **aceitos**, com datas e protocolo, nunca o motivo nem o tipo. São dias corridos, com a mesma conta do relatório mensal.
- **Anular:** na ficha, em "Já emitidas". O código passa a dizer "Declaração anulada", sem o nome, e o aprendiz não baixa mais. Fica na auditoria e não dá para desfazer.
- **Onde fica:** migration `0007` (tipo e anulação). Os textos das três folhas estão em `montarFolha` (`src/lib/declaracao.ts`), usado no PDF e em `/conferir`.
- **Escolha provisória, para a Fundação confirmar:** a folha de faltas diz que o aprendiz "entregou documentos que justificam as ausências" e mostra o número do protocolo.

## Feito em 22/12/2026 (branch `declaracoes`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: o sistema gerar, para o aluno, um documento dizendo que está matriculado, com o curso, o turno e os dias; e pensar em outros documentos que os alunos pedem.
- **Turma** ganhou dias de aula e horário (Cadastros › Turmas; a lista mostra "Falta preencher"). Sem eles a declaração não sai, para ninguém levar uma folha incompleta.
- **Declaração de matrícula em PDF:** o aprendiz baixa sozinho em "Meus envios" › "Baixar declaração de matrícula"; a equipe, na ficha do aprendiz (fica na auditoria).
- **Conferência:** cada folha tem QR code e código. `/conferir` é pública e mostra só o que está no papel, sem o CPF. A declaração guarda o que dizia no dia (`declaracoes.dados`).
- **Onde fica:** regras em `src/lib/declaracao.ts`, banco em `declaracao-servidor.ts`, folha em `documentos/declaracao-pdf.ts`, migration `0006`, teste `testes/e2e/declaracao.js`.
- **No lançamento:** rodar a `0006` e preencher dias e horário das turmas. No site de demonstração isso é automático, sem apagar dados.
- **Escolhas provisórias, para a Fundação confirmar:** usa o nome social, quando há; traz o CPF completo; tem linha para a secretaria assinar, mas não diz se vale sem assinatura; não traz CNPJ nem endereço (não temos).

**Outros documentos que os alunos costumam precisar** (comparecimento, faltas justificadas e a tela de pedidos já foram feitos, ver acima; o usuário escolhe os próximos):
| Documento | Para quê | O que falta |
|---|---|---|
| Declaração com a empresa e o contrato | banco, benefício, transporte | confirmar com a Fundação se pode declarar o vínculo com a empresa |
| Declaração de frequência | escola, benefícios | chamada: este sistema não tem (o da Aprendizagem tem) |
| Declaração de conclusão ou certificado | emprego, currículo | carga horária do curso e regra de aprovação |

## Feito em 22/12/2026 (branch `sem-faixa-demonstracao`, na `main` desde 22/12/2026, com autorização do usuário)
- Pedido do usuário: a faixa "Ambiente de demonstração · Não envie documentos reais" saiu de todas as telas. Não recolocar.
- A frase "O aprendiz envia pelo celular e a secretaria recebe…" saiu da tela inicial, também a pedido.
- Continuam só nas telas de entrada os quadros "Acesso de demonstração", com os logins de teste (somem sem `DEMONSTRACAO` e `DEMO_MODE`).

## Feito em 22/12/2026 (branch `design-natural`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: deixar a visão mais natural e profissional, e fazer a logo virar parte da tela (parecia colada).
- **Uma área de cor forte por tela:** o menu (no celular e no portal do aprendiz, o topo; nas telas públicas, a `Capa`). Fundo, cartões e textos são quase neutros, no tom do tema. A cor viva fica no menu, nos botões e no que está ativo.
- **Logo sem caixa branca:** pintada direto na área colorida, na cor do tema (`public/brand/marca.svg`, componente `Logo`, variáveis `--logo-a` e `--logo-b`). O coração dela aparece bem de leve no fundo (`Coracao`). Relatórios, e-mails e cartaz continuam com a logo nas cores originais.
- Menu solto, com cantos redondos; data do dia no alto do painel; RS e Brasil com a fita da bandeira no canto do título.
- **Regra para telas novas:** o título vem do `Cabecalho` (a classe `banner` não existe mais). Página pública nova usa `Capa`, e o que fica por cima dela leva `na-cor-forte`.

## Feito em 22/12/2026 (branch `aparencia-ajustes`, na `main` desde 22/12/2026, junto com a `design-natural`)
Pedido do usuário: conferir se as cores ficaram boas e se alunos e colaboradores conseguem escolher. No site no ar, os cinco perfis testados
(aluno e secretaria, no celular e no computador, e administradora) escolheram as 13 cores, e a cor continuou ao trocar de tela e ao sair e entrar.
Ajustes achados olhando 17 situações nas 13 cores:
- **"Aguardando análise" tem cor própria e fixa** (`neutro`, azul acinzentado): antes seguia o tema e parecia "recusado" no vermelho e "aceito" no verde.
- No celular, nas telas públicas, o botão Aparência mostra só o ícone: encostava na logo.
- Importar planilha: a coluna da direita não passa mais da borda em telas de 1366 px.
- Cinza dos textos de apoio um pouco mais escuro nas cores da Fundação (contraste AA também sobre linhas destacadas).

## Feito em 22/12/2026 (branch `aparencia`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: cores no sistema inteiro, trocadas por um botão **Aparência** no alto, como nos outros projetos.
- **13 opções:** Pão dos Pobres (padrão), Rio Grande do Sul, Brasil, Roxo vibrante, Azul elétrico, Rosa-choque, Vermelho cereja, Laranja, Amarelo sol, Verde-limão, Turquesa, Arco-íris e Noite neon (escuro).
- O botão está em todas as telas: painel da equipe, celular (só o ícone), aprendiz, entrada, privacidade e página não encontrada. A escolha fica guardada no aparelho (`localStorage`); nada vai para o servidor nem para o banco.
- **Sempre nas cores da Fundação:** relatórios, e-mails, cartaz da divulgação e tudo o que é impresso. Verde de aceito, amarelo de atenção e vermelho de erro têm o mesmo sentido em todos os temas.
- **Onde fica:** cores em `src/app/temas.css`, lista em `src/lib/temas.ts`, botão e janela em `src/components/Aparencia.tsx`.
- **Regra para telas novas:** usar só nomes de cor (`bg-superficie`, `bg-principal text-sobre`, `text-marinho`…), nunca hex nem `bg-white`. Página pública nova precisa do botão `Aparencia`.
- **Tema novo:** copiar um bloco de `temas.css` e acrescentar na lista de `temas.ts`. `temas.test.ts` avisa se algum texto ficar difícil de ler.
- **Testes novos:** `src/lib/temas.test.ts` (contraste AA dos 13 temas) e `testes/e2e/temas.js` (25 telas em 13 cores).

## Feito em 22/12/2026 (branch `telas-de-erro`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: provocar erros para nenhuma tela quebrar ou ficar no nada, e melhorar os relatórios.
- **Telas:** aviso "Carregando…" ao clicar (e "Está demorando mais que o normal" depois de 8 s); sem internet, a tela continua e avisa; falha ao salvar, aceitar ou entrar aparece no próprio formulário, sem perder o que foi digitado; endereço errado dentro do painel mantém o menu; aba aberta durante uma atualização do site se recarrega sozinha; endereços com caracteres estranhos não derrubam mais a lista. Download que passa de 2 min e meio e envio de arquivo parado por 1 min avisam.
- **Relatórios (PDF, Word, Excel):** cabeçalho compacto com o logo ao lado, números em destaque, linhas alternadas, "Fora do prazo" em vermelho, protocolo e datas sem quebrar, "Página 1 de 3" (a identificação do relatório se repete nas folhas seguintes) e aviso de dados de saúde no rodapé. O da empresa tem uma linha por documento, junta por aprendiz. O resumo ganhou barras e a comparação com o mês anterior. No Excel, datas e números são valores de verdade e o total acompanha o filtro.
- **Teste novo:** `testes/e2e/erros.js`.

## Feito em 22/12/2026 (branch `nomes-das-etapas`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: nomes que mostrem o fluxo, para a secretaria não se perder.
- **Para retirar** virou **Aceitos**; **Arquivo** virou **Enviados** no menu e **Enviados à empresa** no título, na situação, nos relatórios e nos nomes dos arquivos.
- Os nomes ficam em `ETAPAS` e `ENVIADO_A_EMPRESA` (`src/lib/regras.ts`). Os endereços (`/equipe/retirada`, `/equipe/arquivo`) e o banco (`retirado_em`, eventos `retirado` e `devolvido`) não mudaram.
- A data em que o aprendiz mandou agora se chama **Recebido** nas telas da equipe e nos relatórios, para não confundir com o envio à empresa.
- O sistema não manda nada à empresa sozinho: "Enviado à empresa" é marcado quando a secretaria baixa.
- **Visual** (pedido do usuário: centralizar e deixar mais moderno): logo no centro do menu, linha ligando Triagem, Aceitos e Enviados, iniciais de quem entrou no rodapé;
  título no centro (`src/components/Cabecalho.tsx`, usado em todas as telas da equipe); colunas curtas das tabelas no centro; conteúdo com no máximo 1440 px.
  Estilos novos em `globals.css`: `cartao` (cartão branco com sombra leve), `chip` e `chip-ativo` (opções redondas). Usar estes nas telas novas.

## Feito em 22/12/2026 (branch `prazo-da-correcao`, na `main` desde 22/12/2026, com autorização do usuário)
Os 4 achados da conferência de 22/12, corrigidos. Os testes novos falham na versão antiga e passam nesta (banco embutido e Storage simulado).
- **Prazo de 48h na correção:** o reenvio usa a data do primeiro envio (`criado_em`). Antes, quem mandou no prazo virava "fora do prazo" só porque a secretaria pediu outra foto.
  O aviso "Já passaram mais de 48 horas" no formulário do aprendiz segue a mesma regra.
- **Exportações vencidas:** além da próxima exportação e da limpeza diária, somem quando alguém da equipe abre uma tela (no máximo uma vez a cada 10 minutos por cópia do site, depois de responder).
  Sem ninguém usando o site, ficam até a limpeza do dia; o link já não funciona desde os 10 minutos.
- **Auditoria de downloads:** quem baixa o relatório mensal (por empresa ou o ZIP) ou uma lista sem documentos fica em Cadastros > Auditoria, filtro "Downloads de listas". O resumo mensal, sem nomes, não é registrado.
- **Notas antigas desta página** sobre a porta 6543: marcadas como superadas.
- **Acabamento do visual:** tabelas cabem inteiras a partir de 1280 px de largura (abaixo disso rolam para o lado); filtro da Auditoria no centro; `docs/telas/` refeita com o menu novo
  (as imagens 6 a 11 e a 13 saem com `ATUALIZAR_TELAS=1 npm run e2e`; as outras foram tiradas à mão).
- Dados fictícios: o 2º envio da Ana agora é sempre uma correção pedida, mandada no prazo há 5 dias (serve ao teste).

## Feito em 22/12/2026 (branch `relatorio-mensal`, na `main` desde 22/12/2026, com autorização do usuário)

Tela nova **Relatório mensal** (`/equipe/relatorio`), para a secretaria e a administração.
- Contas em `src/lib/relatorio-mensal.ts`, sem banco nem tela, com testes: só aceitos, dias corridos dentro do mês, dia repetido do mesmo aprendiz conta uma vez.
- Documentos em `src/lib/documentos/mensal.ts`, nos mesmos geradores de Excel, Word e PDF (ganharam linha de total e quebra de linha na célula). Download em `/api/equipe/relatorio`.
- Um arquivo por empresa (ZIP), para nenhuma receber aprendiz de outra, e um resumo sem nomes para uso interno.
- `MenuBaixar.tsx` é o menu de baixar compartilhado entre as listas e o relatório.
- Teste de ponta a ponta: `testes/e2e/relatorio.js`.
- Sem mudança no banco.

## Feito em 22/12/2026 (branch `revisao-geral`, na `main` desde 22/12/2026, com autorização do usuário)
Pedido do usuário: avaliar o sistema inteiro e melhorar tudo antes de continuar.

**Segurança e privacidade**
- **Vazamento corrigido:** as páginas de cadastros só conferiam o login no layout.
  Pelo pedido interno que o Next faz na navegação, dava para ler sem login aprendizes (CPF e nascimento), turmas, empresas, tipos e importação.
  Agora **toda página confere o login ela mesma** (`exigirEquipe`/`exigirAdmin`); `protecao.test.ts` e `seguranca.js` garantem isso.
- Limpeza diária: se o Storage falhar, o registro fica para tentar de novo (antes o documento ficava guardado para sempre). O expurgo apaga também o nome original do arquivo.
- Texto de ciência do envio agora diz que o documento pode ser repassado à empresa (dizia "só pela secretaria", diferente de `/privacidade`). **Passar pelo DPO.**

**Banco e velocidade**
- **Site de demonstração:** cada cópia nova do site reaplicava todas as migrations numa transação, travando as tabelas para todo mundo.
  Agora uma consulta só confere a marca em `demonstracao.marca` e, se está em dia, não mexe em nada. Provável parte das quedas de 21/12.
- Migration `0005`: índices que faltavam e a visão `vinculos_atuais` (turma e empresa de hoje, num lugar só, no fuso de Porto Alegre: `current_date` é UTC e virava o dia às 21h).
- Filtros numa consulta em vez de quatro; miniaturas prontas ficam na memória; ZIP lê vários arquivos ao mesmo tempo; registros em lote.
- Datas impossíveis (31/02) no endereço ou no formulário não dão mais erro 500. Dois toques em "Enviar" não criam erro.

**Telas da equipe**
- Prévia: anterior/próximo (botões e setas), girar e ampliar sem cortar a foto, recado do aprendiz, avança sozinha depois de decidir e mantém os filtros.
- **Voltar para a Triagem** (`reabrir`, evento `reaberto`): desfaz aceito não retirado, correção pedida ou recusado.
- Aviso de possível repetido; na página do envio, outros envios do aprendiz e quem abriu ou baixou o documento.
- Menu **Baixar esta lista** (mostra que está preparando e o motivo se falhar). Mensagens de erro em vermelho (saíam em verde).
- Filtros numa linha, o resto em "Mais filtros"; barra de seleção acompanha a rolagem; aviso quando passa de 500; busca por nome social e CPF.
- Celular: listas viram cartões, sem rolar para o lado. A lista se atualiza ao voltar para a aba. Falha numa tela mantém o menu.

**Telas do aprendiz**
- Nascimento digitado só com números (dd/mm/aaaa). Fotos HEIC do iPhone viram JPEG. Protocolo não quebra em duas linhas.

**Não mexido de propósito:** a tela de colaborador continua mostrando tudo dos jovens (nome, dados e prévia do documento), como o usuário confirmou.
O e-mail de correção continua levando o motivo escrito pela secretaria (a tela agora pede para não escrever diagnóstico nem CID).

## Feito em 21/12/2026, fim da tarde (dados da demonstração recomeçados)
- Pedido do usuário: recomeçar os dados da demonstração com as fotos novas. Sem acesso ao Supabase, o recomeço ficou no próprio sistema:
  tabela `demonstracao` guarda a versão dos dados fictícios; se for menor que `VERSAO_DADOS_DEMONSTRACAO` (`db.ts`, hoje 2), o site de
  demonstração esvazia o bucket `atestados`, apaga as tabelas (`truncate`), reinicia os protocolos e semeia de novo, uma vez só.
  Só com `DEMONSTRACAO=true`. Sem botão nem endereço: ninguém consegue disparar de fora.
- Testado com Postgres e Storage simulado: banco vazio cria; dados antigos são trocados (140 arquivos, não 280); na versão nova, nada muda.
- Login e sessões abertas no site caem depois do recomeço (os usuários de teste são recriados): é só entrar de novo.

## Feito em 21/12/2026, à tarde (diagnóstico e uma conexão por cópia)
- **Troca automática para a porta 6543 (`pooler-automatico`): desfeita.** Publicada, o login da equipe parou por cerca de 15 minutos;
  voltou com o commit "Desfaz: troca automática para o Transaction pooler". `src/lib/endereco-banco.ts` ficou só para o diagnóstico.
- **Diagnóstico** `/api/equipe/diagnostico` (só com a equipe logada; nunca mostra endereço nem senha):
  - sem parâmetro: porta e modo em que o site está ligado (no ar: 5432, sessão; a troca que o usuário fez na Vercel não chegou ao site);
  - `?conexoes=1`: conexões abertas no banco por programa e situação. No ar havia só ~9 do Supavisor, todas novas: **não há conexões presas**;
    as 15 vagas só acabam nos picos, quando várias cópias do site conectam juntas;
  - `?testar=transacao`: abre uma ligação à parte pela porta 6543 e roda as consultas do login. **No ar, trava sem resposta** (mais de 170 s).
    Causa ainda desconhecida. Para investigar: logs da Vercel e do Supabase (Logs > Pooler) durante esse teste.
- **Uma conexão por cópia do site** (`max: 1` na Vercel; `BANCO_MAX_CONEXOES` muda): as 15 vagas do Session pooler rendem o dobro.
  Testado com Postgres e no modo demonstração com 1 conexão: nenhuma parte do código consulta por fora de uma transação aberta.
- **Espera maior por vaga:** `nova-tentativa.ts` tenta até 6 vezes (cerca de 9 s no total) antes de mostrar "tente de novo".

## Feito em 21/12/2026 (branch `relatorios-resistentes`, na `main` desde 21/12/2026)
- Teste de carga no site no ar (3 pessoas ao mesmo tempo, abrindo listas e baixando relatórios com documentos): o login e as listas
  aguentaram depois de `conexoes-fecham-sozinhas`, mas alguns relatórios com documentos deram erro 500 (intermitente; sozinhos, funcionam).
- **Banco** (`src/lib/nova-tentativa.ts`, usado por `query` e `transacao` em `db.ts`): quando falta vaga no pooler ou a conexão demora,
  tenta de novo (hoje até 6 vezes, cerca de 9 s). Só repete falhas ao conectar; uma transação que já começou nunca é repetida.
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
- ~~A troca do `DATABASE_URL` para o Transaction pooler continua recomendada.~~ **Superado: não trocar**, a conexão por ele trava no ar.

## Feito em 21/12/2026 (branch `conexao-transaction-pooler`, na `main` desde 21/12/2026)
- **Problema achado no site no ar:** depois de vários downloads pesados seguidos, o login e os relatórios responderam "Algo deu errado"
  por alguns minutos e depois voltaram sozinhos. Causa provável: o `DATABASE_URL` usa o **Session pooler** do Supabase (porta 5432), que
  tem poucas vagas no plano gratuito; cada cópia do site aberta pela Vercel segura as suas conexões. Sem acesso aos registros da Vercel, não deu para confirmar.
- **Correção:** `src/lib/db.ts` aceita o **Transaction pooler** (porta 6543), que divide poucas conexões entre muitas cópias. Nele, os
  comandos preparados ficam desligados (`prepare: false`), como o Supabase pede. O Session pooler continua funcionando.
- **Testado** com um PgBouncer em modo transação (3 vagas) na frente do Postgres de teste: todos os testes no navegador, nos modos
  normal e demonstração, passaram por ele.
- **Superado, não fazer** (a porta 6543 travou no ar; veja o alto da página). A orientação da época era: na Vercel, em Settings > Environment Variables, trocar o `DATABASE_URL` pelo endereço do Transaction pooler
  (Supabase, botão Connect; mesmo usuário e senha, porta 6543) e publicar de novo (Deployments > Redeploy).
- Na época, os documentos passaram a indicar o Transaction pooler; hoje indicam o Session pooler (5432).

## Feito em 20/12/2026 (branch `documentos-nos-relatorios`, na `main` desde 21/12/2026)
Pedido do usuário: "o cerne do sistema é a documentação que os jovens enviam": ver o documento em todas as listas e mandar ao RH das empresas relatórios **com os documentos junto**.
1. **Olhinho em todas as listas:** miniatura (foto ou primeira página do PDF) com um olho; abre todos os arquivos do envio juntos, cada um com "Abrir em outra aba" e "Baixar".
2. **Baixar com os documentos** (no alto da lista e na seleção): **PDF completo** (relação, depois ficha e folha de cada aprendiz), **Word completo** e **Excel completo** (ZIP com o arquivo, a pasta `anexos/` e um LEIA-ME; links para abrir cada original). O ZIP por turma continua. "Só a lista" continua em Excel, Word e PDF.
3. **Ordens novas:** por empresa com nomes de A a Z e por empresa pela data, com um bloco por empresa na tela e nos documentos. Ordem "data" agora é pela data do atestado.
4. **Downloads grandes na Vercel** (limite de 4,5 MB por resposta): o arquivo vai para o bucket privado `exportacoes` do Supabase (criado sozinho) e baixa por link de 10 minutos; é apagado depois de 30 minutos.
5. **Demonstração:** os dados fictícios agora têm fotos (inclinadas, como foto de celular), frente e verso e PDFs, para a prévia parecer real.
6. **Junção com o trabalho da outra conta (menu lateral, nomes dos arquivos):** os relatórios usam os nomes de `nome-arquivo.ts` (ex.: `Atestados - Arquivo - novembro de 2026 - com documentos.pdf`). Achado e corrigido: a biblioteca do Supabase codificava duas vezes o nome do download ("Clínica" chegava como "Cl%C3%ADnica"); agora o nome vai no link pelo nosso código (`storage.ts`). Os testes no navegador usam idioma UTF-8 (sem isso, o Chromium troca nomes com acento por "download").
7. **Testes:** 41 de unidade; navegador nos modos local, Supabase simulado, Postgres e demonstração: tudo passou, acessibilidade sem problemas.

As fotos fictícias novas já estão no site de demonstração desde 21/12/2026 (recomeço automático, veja acima).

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
- [x] Lembrete por e-mail para quem não reenviou a correção (2 dias, 22/12/2026, branch `lembrete-correcao`). Só sai de verdade com o Resend configurado.
- [x] Relatório por mês e por empresa com totais (22/12/2026, branch `relatorio-mensal`).
- **Visão do educador: não fazer.** O usuário decidiu em 23/12/2026 que o educador não precisa de acesso.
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

### Barra de aviso (retirada em 22/12/2026)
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
