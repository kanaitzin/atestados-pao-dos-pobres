# Guia rápido da secretaria

Como usar o portal de atestados no dia a dia. As telas citadas estão em `docs/telas/`.

## Entrar
Abra o site e clique em **Acesso da equipe** (no rodapé), depois em **Entrar com Google**, com o e-mail da Fundação.
Quem ainda não tem acesso pede para uma administradora cadastrar o e-mail em **Cadastros → Equipe**.

## O caminho de um atestado

```
Aprendiz envia → Triagem → Para retirar → (Baixar ZIP) → Arquivo
                     ↘ Com o aprendiz (correção ou recusado)
```

### 1. Triagem: conferir o que chegou
O número azul ao lado de **Triagem** mostra quantos documentos esperam conferência. A fila começa pelo mais antigo.

Abra o documento e confira:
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
3. Clique em **Baixar ZIP e mover para o Arquivo**.

O ZIP vem com **uma pasta por turma**, arquivos com nome padronizado (aprendiz, tipo, datas, protocolo) e um `resumo.csv`.
O que foi baixado sai de "Para retirar" e vai para o **Arquivo**: assim ninguém baixa duas vezes.

**Baixar planilha (CSV)** gera a lista filtrada com os dias de falta separados por mês (um atestado de 30/10 a 02/11 conta dias em outubro e em novembro).

### 3. Arquivo
Tudo que já foi retirado. Dá para **Baixar ZIP de novo** ou **Devolver para "Para retirar"**, se foi movido por engano.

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
- Não encaminhe atestados por WhatsApp ou e-mail pessoal. Sugestão: para a empresa, mande só o que ela precisa (datas e dias, como na planilha CSV), e o documento só quando ela exigir.
- Depois de usar o ZIP, guarde no local oficial da Fundação e apague da pasta de Downloads.
- Cada abertura de documento fica registrada com o nome de quem abriu.
- Ao sair do computador, clique em **Sair**.
