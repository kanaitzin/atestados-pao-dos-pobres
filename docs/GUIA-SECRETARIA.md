# Guia rápido da secretaria

Como usar o portal de atestados no dia a dia. As telas citadas estão em `docs/telas/`.

## Entrar
Abra o site e clique em **Entrar como colaborador**, depois em **Entrar com Google**, com o e-mail da Fundação.
Quem ainda não tem acesso pede para uma administradora cadastrar o e-mail em **Cadastros → Equipe**.

## Escolher as cores da tela
No alto de qualquer tela, clique em **Aparência** (no celular, o ícone de paleta) e escolha: Rio Grande do Sul, Brasil, roxo, azul, rosa e outras.
A troca vale em todas as telas e fica guardada naquele computador ou celular. Os relatórios e o cartaz continuam nas cores da Fundação.

## O caminho de um atestado

```
Aprendiz envia → Triagem → Aceitos → (Baixar com os documentos) → Enviados à empresa
                     ↘ Com o aprendiz (correção ou recusado)
```

### Hoje: a primeira tela
Depois de entrar, **Hoje** mostra o que espera a secretaria: documentos para conferir, aceitos que ainda não foram para a empresa, pedidos e correções paradas. Em cada quadro aparecem os três mais antigos e há quantos dias esperam; em amarelo, os de 3 dias ou mais. No fim, **Afastados hoje** lista quem tem documento aceito que cobre o dia de hoje.

### 1. Triagem: conferir o que chegou
O número ao lado de **Triagem** mostra quantos documentos esperam conferência. A fila começa pelo mais antigo.

Em **todas as listas**, cada linha mostra uma **miniatura** do documento com um **olhinho** (foto ou a primeira página do PDF). Um número no canto mostra quando o aprendiz mandou mais de um arquivo (frente e verso, por exemplo). Clique na miniatura para ver **todos os arquivos do envio juntos**, um embaixo do outro, sem sair da lista. Cada arquivo tem **Abrir em outra aba** e **Baixar**.

Na própria janela dá para **girar** e **ampliar** a foto (**+** e **−**), e passar para o documento **anterior** ou **próximo** pelos botões ou pelas setas do teclado. Se o aprendiz escreveu um recado, ele aparece ali.

Na Triagem, a mesma janela tem **✓ Aceitar documento**, **Pedir correção** e **✕ Recusar**. Depois de decidir, ela já mostra o próximo (dá para desligar) e os filtros da lista continuam como estavam.

O aviso **Pode ser repetido** aparece quando o mesmo aprendiz tem outro envio que cobre algum dos mesmos dias.

Confira:
- dá para ler, e o documento aparece inteiro;
- o nome é do aprendiz que enviou;
- as datas do documento batem com as que o aprendiz informou;
- o tipo escolhido está certo.

Depois escolha:
- **Aceitar documento**: vai para **Aceitos**.
- **Pedir correção**: escreva o que precisa mudar (ex.: "a foto cortou a data"). O aprendiz recebe um e-mail e reenvia no mesmo protocolo. O reenvio volta para a Triagem.
- **Recusar**: escreva o motivo (ex.: "documento de outra pessoa"). Use só quando não há o que corrigir.

A etiqueta **Fora do prazo** mostra que o envio passou das 48 horas da data do atestado. O sistema não bloqueia: a decisão é de vocês.

Depois de decidir, o sistema já abre o próximo da fila.

**Clicou errado?** Abra o envio (pelo nome do aprendiz) e clique em **Voltar para a Triagem**. Vale para aceitos que ainda não foram enviados à empresa, correções pedidas e recusados. O histórico mostra quem desfez. Se já saiu um e-mail de correção ou recusa, o aprendiz não é avisado de novo: se for o caso, fale com ele.

### 2. Aceitos: separar e baixar
Aqui ficam os aceitos que ainda não foram mandados à empresa.
1. Use os filtros: **Este mês**, **Mês passado** ou as datas, a turma e a empresa. Curso, turno, tipo e prazo ficam em **Mais filtros**. A busca aceita nome, nome social, CPF ou protocolo.
2. Marque os documentos (ou **Selecionar todos**, ou a caixa do título de uma turma ou empresa para marcar o grupo inteiro).
3. Na barra azul que aparece, escolha:
   - **PDF completo**: um só PDF. Primeiro a relação (com o símbolo do Pão dos Pobres, no padrão ABNT), depois, para cada aprendiz, a ficha (nome, turma, empresa, documento, datas, dias, protocolo) e a folha do documento, na mesma ordem da relação. O jeito mais simples de mandar ao RH.
   - **Word completo**: um ZIP com o arquivo Word e a pasta `anexos`. No Word, cada aprendiz tem a ficha, a imagem do documento e o link **Abrir o arquivo original**.
   - **Excel completo**: um ZIP com a planilha e a pasta `anexos`. Na aba **Atestados**, a coluna **Folha** leva à imagem do documento (aba **Documentos**) e a coluna **Arquivo original** abre o arquivo.
   - **ZIP por turma**: só os arquivos originais, **uma pasta por turma**, com nome padronizado (aprendiz, tipo, empresa, datas, protocolo) e um `resumo.csv`.
4. Deixe marcado **Ao baixar, passar para Enviados**: o que foi baixado sai de **Aceitos** e ninguém manda duas vezes.
5. **Mande o arquivo à empresa** (por e-mail, por exemplo). O sistema não manda sozinho: ele só marca como enviado quando você baixa.

**Word e Excel completos:** antes de abrir, **descompacte o ZIP** (no Windows, botão direito e **Extrair tudo**). Os links para os arquivos originais só funcionam com a pasta `anexos` ao lado do arquivo. Para mandar ao RH, mande o ZIP inteiro. Tem um `LEIA-ME.txt` dentro explicando isso.

O nome do arquivo baixado já diz a empresa, a turma ou o curso (quando são os mesmos em todos os documentos marcados), a quantidade e o período.
Arquivos grandes (muitos documentos) levam alguns segundos para ficar prontos. O limite é de 300 documentos por vez: acima disso, filtre por período, empresa ou turma.

### Baixar a lista inteira, com ou sem os documentos
Em todas as listas, no alto à direita, clique em **Baixar esta lista**:
- **Com os documentos: PDF completo, Word completo, Excel completo** gera, com os filtros que estão na tela, a relação seguida da folha de cada documento (como no passo 2 acima), sem precisar marcar nada.
- **Só a lista, sem os documentos: Excel, Word, PDF** gera só a relação.

Os três saem no padrão ABNT (folha A4 deitada, margens de 3 cm em cima e à esquerda e de 2 cm embaixo e à direita, Times New Roman, página numerada no canto) e com o símbolo do Pão dos Pobres. No alto vêm os números em destaque (documentos, dias, empresas e quantos chegaram fora do prazo). O que é igual em todas as linhas, como a situação ou a empresa, sai da tabela e aparece uma vez só no alto.

No Excel, as datas e os números servem para ordenar, filtrar e somar: ao filtrar, o total embaixo acompanha. Quando a lista pega mais de um mês, os dias de falta vêm também separados por mês (um atestado de 30/10 a 02/11 conta dias em outubro e em novembro).

O nome do arquivo leva os filtros escolhidos, por exemplo `Atestados - Aceitos - Empresa X - Suporte em TI - novembro de 2026.xlsx`. Sem período escolhido, leva a data em que foi emitido.

### Ordem da lista
No campo **Ordenar** dos filtros:
- **Nome do aprendiz (A a Z)**: ordem alfabética. Junto com o período (**de** e **até**), dá a lista de A a Z de um dia ou de um mês;
- **Data do atestado, mais antigos** ou **mais recentes primeiro**: ordem cronológica;
- **Por empresa, nomes de A a Z**: um bloco por empresa e, dentro dele, os aprendizes em ordem alfabética;
- **Por empresa, pela data do atestado**: um bloco por empresa e, dentro dele, a ordem das datas.

Para mandar a uma empresa só, escolha a empresa no filtro **Empresa**. A ordem escolhida vale para a tela e para tudo o que for baixado, com ou sem os documentos. Nas ordens por empresa, o arquivo baixado também sai separado em blocos, com o total de documentos e de dias de cada empresa.

### 3. Enviados (à empresa)
Tudo que já foi baixado para mandar à empresa, com o dia e quem baixou. Dá para baixar de novo em qualquer formato (marque e use a barra azul) ou **Voltar para Aceitos**, se passou por engano.

### 4. Com o aprendiz
Correções pedidas que o aprendiz ainda não reenviou, e documentos recusados. Serve para cobrar quem está pendente.

**O sistema cobra sozinho uma vez:** se o aprendiz não reenviar, ele recebe um lembrete por e-mail 2 dias depois do pedido de correção, às 10h. A lista mostra **Lembrete enviado em** com a data. Se mesmo assim o documento não vier, fale com o aprendiz. Quem está com **Sem e-mail: avise por outro meio** não recebe aviso nenhum: vale completar o cadastro.

## Relatório mensal: fechar o mês com as empresas
Em **Relatório mensal**, no menu, está a soma do mês por empresa: aprendizes, documentos, dias e envios fora do prazo. Escolha o mês (**Este mês** e **Mês passado** são atalhos) e, se quiser, uma empresa. Clique no nome da empresa para ver aprendiz por aprendiz.

**Antes de baixar, olhe o aviso amarelo.** Ele mostra os documentos do mês que ainda estão na Triagem ou com o aprendiz. Eles só entram na conta depois de aceitos.

Em **Baixar relatório**:
- **Um arquivo por empresa**: um ZIP com um arquivo para cada empresa. É o que vai para o RH: cada arquivo tem só os aprendizes daquela empresa. Mande a cada uma só o arquivo dela, nunca o ZIP inteiro.
- **Resumo de todas as empresas**: só os totais, sem nomes de aprendizes, com a comparação com o mês anterior, para uso interno.

Para uma empresa só, use os botões **PDF** e **Excel** na linha dela.

Como é contado:
- só documentos **aceitos** (os que já estão em Enviados à empresa também);
- dias corridos dentro do mês, com fim de semana. Um atestado de 30/10 a 02/11 conta 2 dias em outubro e 2 em novembro;
- se o mesmo aprendiz tem dois documentos no mesmo dia, o dia conta uma vez só;
- a empresa é a que o aprendiz tinha quando enviou;
- **faltas sem documento não aparecem**, porque o sistema só conhece o que foi enviado.

## Pedidos dos aprendizes
No menu, em **Pedidos**. O número mostra quantos são novos. A resposta aparece no celular de quem pediu.
- **Estamos fazendo**: avisa que vocês já viram. A mensagem é opcional.
- **Está pronto**: diga como receber, por exemplo “Pode buscar na secretaria, das 8h às 17h”.
- **Anexar documento**: mande o PDF ou a foto junto com a resposta, até 4 MB. O aprendiz baixa pelo celular, e a mensagem passa a ser opcional. Para trocar ou tirar depois, use **Reabrir**.
- **Não foi possível**: diga o motivo.
- Respondeu errado? Em **Concluídos**, clique em **Reabrir**.
- Pedido de comparecimento: use o link **emitir na ficha**, faça a declaração e depois volte e marque como pronto.

## Cadastros
- **Aprendizes**: novo aprendiz, troca de turma ou empresa, desativar quem saiu do programa. Quem está desativado não consegue entrar.
  - **Mensagem de boas-vindas**: depois de cadastrar, a ficha abre com um texto pronto que explica como entrar no site. Copie, ou clique em **Abrir no WhatsApp** se o cadastro tiver o celular com DDD. Ela continua na ficha para mandar de novo.
- **Turmas**: preencha os **dias de aula e o horário**. Eles saem na declaração de matrícula; onde faltar, a lista mostra “Falta preencher”.
  - **Virada do ano ou fim do programa**: abra a turma. Em **Aprendizes desta turma**, marque quem você quer (ou **Marcar todos**) e escolha **Mudar de turma** ou **Desativar**. O sistema pede confirmação. Desativou sem querer? Abra **Inativos**, na mesma página, e clique em **Reativar**.
- **Declarações**: ficam na ficha do aprendiz. Quem receber a folha confere pelo QR code se ela é verdadeira.
  - **Matrícula** e **faltas justificadas**: o aprendiz também baixa sozinho pelo celular. A de faltas mostra só os documentos aceitos, sem o motivo.
  - **Comparecimento**: só vocês fazem. Informem o dia, a chegada, a saída e a atividade. Depois ela aparece no celular do aprendiz.
  - **Assinatura**: em “Já emitidas”, clique em **Pedir assinatura**. O aprendiz também pode pedir. A coordenação assina no menu **Assinaturas**, e a folha passa a sair assinada.
  - **Saiu com erro?** Em “Já emitidas”, clique em **Anular** e faça outra. Quem conferir a antiga vai ver que foi anulada.
- **Importar planilha**: para cadastrar ou atualizar muitos de uma vez (.xlsx ou .csv). Use o modelo da própria tela. O sistema mostra uma prévia linha a linha antes de gravar.
- **Turmas, Empresas, Cursos, Tipos de documento**: listas usadas nos filtros e no envio.

Só para administradoras:
- **Equipe**: quem pode entrar e com qual papel. Para autorizar alguém a assinar declarações, preencha o cargo em “Assina declarações como”. A pessoa assina com o próprio login, que não deve ser emprestado.
- **Auditoria**: quem mudou o quê nos cadastros e quem baixou listas e relatórios.
- **Retenção**: apagar os arquivos antigos conforme o prazo combinado com o DPO.

## Divulgação
Em **Divulgação** está o cartaz A4 com QR code para imprimir e colar nas salas, e a mensagem pronta para o WhatsApp das turmas.

## Quando o aprendiz diz que não consegue entrar
1. **Confira o cadastro** em Cadastros → Aprendizes: CPF e data de nascimento iguais aos do documento, e aprendiz ativo.
2. **Bloqueio por tentativas:** depois de 8 erros seguidos, o sistema bloqueia por 15 minutos (e por um dia depois de 20 erros). É proteção contra quem tenta adivinhar a data de nascimento de outra pessoa.
3. **Arquivo grande:** o limite é 5 MB por arquivo. Fotos já são diminuídas sozinhas pelo sistema. PDF grande precisa ser diminuído antes.

## Cuidados com os dados (LGPD)
Atestado é **dado de saúde**, e muitos aprendizes são menores de idade.
- Abra e baixe atestados só nos computadores da Fundação, nunca no celular pessoal.
- Não encaminhe atestados por WhatsApp ou e-mail pessoal. Sugestão: para a empresa, mande só o que ela precisa (datas e dias, como na lista em Excel ou PDF), e o documento só quando ela exigir.
- Depois de usar o PDF, o Word, o Excel ou o ZIP, guarde no local oficial da Fundação e apague da pasta de Downloads.
- Cada documento que sai num arquivo baixado também fica registrado, com o nome de quem baixou.
- Cada abertura de documento fica registrada com o nome de quem abriu. Na página do envio, em **Quem abriu ou baixou o documento**, dá para conferir.
- Ao sair do computador, clique em **Sair**.
