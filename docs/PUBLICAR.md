# Como colocar no ar (Vercel + Supabase)

Use contas **da Fundação**, não pessoais. Nada aqui foi testado contra contas reais ainda:
o driver do Supabase e o envio pelo Resend seguem a documentação oficial, mas precisam de um teste no primeiro deploy.

## 1. Supabase (banco + arquivos)
1. Crie um projeto na região **São Paulo (sa-east-1)**.
2. No SQL Editor, rode em ordem os arquivos de `supabase/migrations/` (`0001` a `0004`) e depois `supabase/setup-storage.sql`.
3. Cadastre a primeira administradora. Com o login do Google (passo 3), basta o e-mail:
   ```sql
   insert into usuarios_equipe (nome, email, papel) values ('Nome', 'email@paodospobres...', 'admin');
   ```
   Sem Google, inclua uma senha (gere o hash com `node -e "console.log(require('bcryptjs').hashSync('SENHA', 10))"`):
   ```sql
   insert into usuarios_equipe (nome, email, senha_hash, papel) values ('Nome', 'email@...', 'HASH', 'admin');
   ```
   As demais pessoas da equipe a administradora cadastra pela tela **Cadastros > Equipe**.
4. Anote: a URL do projeto, a chave `service_role` e a string de conexão (Session pooler).

## 2. Resend (e-mail)
1. Crie a conta e verifique o domínio de envio (registros DNS).
2. Gere a chave de API.

## 3. Google (login da equipe)
1. Em [console.cloud.google.com](https://console.cloud.google.com), com a conta Google Workspace da Fundação, crie um projeto.
2. **Tela de consentimento OAuth**: tipo **Interno** (só contas da Fundação).
3. **Credenciais > Criar ID do cliente OAuth > Aplicativo da Web**. Em "URIs de redirecionamento autorizados", coloque
   `https://SEU-SITE/api/auth/google/callback`.
4. Copie o ID e a chave secreta para `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, e o domínio do e-mail institucional em `GOOGLE_DOMINIO`.
5. Quando todas estiverem entrando pelo Google, ligue `EQUIPE_SO_GOOGLE=true` para esconder o login por senha.

O botão só deixa entrar quem estiver cadastrado e ativo em **Cadastros > Equipe**. Desativar alguém corta o acesso na hora, mesmo com a sessão aberta.

## 4. Vercel
1. Importe o repositório. A região `gru1` (São Paulo) já está no `vercel.json`.
2. Preencha as variáveis do `.env.example`, com `DEMO_MODE` **vazio**. `SESSION_SECRET` é obrigatória: gere com `openssl rand -hex 32`. Sem ela o sistema não sobe.
3. Depois do deploy, entre como administradora: confira cursos e turmas, cadastre as empresas e a equipe e importe a planilha dos aprendizes.

## 5. Retenção (depois de decidir o prazo com o DPO)
Configure `RETENCAO_MESES` (ex.: 24). A tela **Cadastros > Retenção** mostra quantos envios seriam afetados e tem o botão de expurgo.
Com `RETENCAO_AUTOMATICA=true`, o cron diário faz isso sozinho. Envios que aguardam triagem nunca são apagados.

## 6. Conferir no primeiro dia
- [ ] Aprendiz real envia foto pelo celular (4G) e recebe o e-mail
- [ ] Secretaria entra com o Google institucional; uma conta Gmail pessoal é recusada
- [ ] Secretaria abre PDF e foto na triagem
- [ ] Baixar ZIP move para o Arquivo
- [ ] `https://SEU-SITE/api/cron/limpeza` sem o cabeçalho de autorização responde 401
