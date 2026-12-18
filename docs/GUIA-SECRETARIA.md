# Guia rápido da secretaria

Como usar o portal de atestados no dia a dia. As telas citadas estão em `docs/telas/`.

## Entrar
Abra o site e clique em **Entrar como colaborador**, depois em **Entrar com Google**, com o e-mail da Fundação.
Quem ainda não tem acesso pede para uma administradora cadastrar o e-mail em **Cadastros → Equipe**.

## O caminho de um atestado

```
Aprendiz envia → Triagem → Para retirar → (Baixar PDF único ou ZIP) → Arquivo
                     ↘ Com o aprendiz (correção ou recusado)
```

### 1. Triagem: conferir o que chegou
O número azul ao lado de **Triagem** mostra quantos documentos esperam conferência. A fila começa pelo mais antigo.

Na lista, cada linha mostra uma **miniatura** do documento. Clique nela para ver a **prévia grande** sem sair da lista. Ali mesmo dá para **✓ Aceitar documento**, **Pedir correção** ou **✕ Recusar**. Para ver todos os arquivos, girar ou ampliar, use **Abrir o envio completo**.

Confira:
- dá para ler, e o documento aparece inteiro;
- o nome é do aprendiz que enviou;
- as datas do documento batem com as que o aprendiz informou;
- o tipo escolhido está certo.

Depois escolha:
- **Aceitar documento**: vai para **Para retirar**.
- **Pedir correção**: escreva o que precisa mudar (ex.: "a foto cortou a data"). O aprendiz recebe um e-mail e reenvia no mesmo protocolo. O reenvio volta para a Triagem.
- **Recusar**: escreva o motivo (ex.: "documento de outra pessoa"). Use só quando não há o que corrigir.

A etiqueta **Fora do prazo** mostra que o envio passou das 48 horas da data do atestado. O sistema não bloqueia: a decisão é de vocês.

Depois de decidir, o sistema já abre o próximo da fila.

### 2. Para retirar: separar e baixar
Aqui ficam os aceitos que ainda não foram baixados.
1. Use os filtros: **Este mês**, **Mês passado** ou as datas, mais curso, turma, turno e empresa.
2. Marque os documentos (ou **Selecionar todos**).
3. Escolha como baixar:
   - **Baixar PDF único e mover para o Arquivo**: um só PDF, pronto para mandar à empresa. Primeiro vem a relação (com o símbolo do Pão dos Pobres, no padrão ABNT), depois uma cópia de cada documento, na mesma ordem.
   - **Baixar ZIP e mover para o Arquivo**: **uma pasta por turma**, arquivos com nome padronizado (aprendiz, tipo, empresa, datas, protocolo) e um `resumo.csv`.

O nome do ZIP e do PDF único já diz a empresa, a turma ou o curso (quando são os mesmos em todos os documentos marcados), a quantidade e o período.
O que foi baixado sai de "Para retirar" e vai para o **Arquivo**: assim ninguém baixa duas vezes.

### Baixar a lista em Excel, Word ou PDF
Em todas as listas, no alto à direita, **Baixar lista: Excel, Word, PDF** gera a lista com os filtros que estão na tela. Os três saem no padrão ABNT (folha A4 deitada, margens de 3 cm em cima e à esquerda e de 2 cm embaixo e à direita, Times New Roman, página numerada no canto) e com o símbolo do Pão dos Pobres. No Excel, os dias de falta vêm separados por mês (um atestado de 30/10 a 02/11 conta dias em outubro e em novembro).

O nome do arquivo leva os filtros escolhidos, por exemplo `Atestados - Para retirar - Empresa X - Suporte em TI - novembro de 2026.xlsx`. Sem período escolhido, leva a data em que foi emitido.

### Ordem da lista
No campo **Ordenar** dos filtros:
- **Data de envio, mais antigos** ou **mais recentes**: ordem cronológica;
- **Nome do aprendiz (A a Z)**: ordem alfabética.

A ordem escolhida vale para a tela, para a lista baixada e para o PDF único.

### 3. Arquivo
Tudo que já foi retirado. Dá para **Baixar ZIP de novo**, **Baixar PDF único** ou **Devolver para "Para retirar"**, se foi movido por engano.

### 4. Com o aprendiz
Correções pedidas que o aprendiz ainda não reenviou, e documentos recusados. Serve para cobrar quem está pendente.

## Cadastros
- **Aprendizes**: novo aprendiz, troca de turma ou empresa, desativar quem saiu do programa. Quem está desativado não consegue entrar.
- **Importar planilha**: para cadastrar ou atualizar muitos de uma vez (.xlsx ou .csv). Use o modelo da própria tela. O sistema mostra uma prévia linha a linha antes de gravar.
- **Turmas, Empresas, Cursos, Tipos de documento**: listas usadas nos filtros e no envio.

Só para administradoras:
- **Equipe**: quem pode entrar e com qual papel.
- **Auditoria**: quem mudou o quê nos cadastros.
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
- Depois de usar o ZIP ou o PDF único, guarde no local oficial da Fundação e apague da pasta de Downloads.
- Cada abertura de documento fica registrada com o nome de quem abriu.
- Ao sair do computador, clique em **Sair**.
