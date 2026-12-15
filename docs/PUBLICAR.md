# Como colocar no ar (Vercel + Supabase)

Use contas **da Fundação**, não pessoais. Nada aqui foi testado contra contas reais ainda:
o driver do Supabase e o envio pelo Resend seguem a documentação oficial, mas precisam de um teste no primeiro deploy.

## 1. Supabase (banco + arquivos)
1. Crie um projeto na região **São Paulo (sa-east-1)**.
2. No SQL Editor, rode em ordem: `supabase/migrations/0001_inicial.sql`, `0002_uploads.sql`, `0003_rls.sql` e depois `supabase/setup-storage.sql`.
3. Cadastre o primeiro usuário da secretaria (gere o hash com `node -e "console.log(require('bcryptjs').hashSync('SENHA', 10))"`):
   ```sql
   insert into usuarios_equipe (nome, email, senha_hash, papel) values ('Nome', 'email@...', 'HASH', 'admin');
   ```
4. Anote: a URL do projeto, a chave `service_role` e a string de conexão (Session pooler).

## 2. Resend (e-mail)
1. Crie a conta e verifique o domínio de envio (registros DNS).
2. Gere a chave de API.

## 3. Vercel
1. Importe o repositório. A região `gru1` (São Paulo) já está no `vercel.json`.
2. Preencha as variáveis do `.env.example`, com `DEMO_MODE` **vazio**.
3. Depois do deploy, entre como secretaria: cadastre cursos, empresas e turmas e importe a planilha dos aprendizes.

## 4. Conferir no primeiro dia
- [ ] Aprendiz real envia foto pelo celular (4G) e recebe o e-mail
- [ ] Secretaria abre PDF e foto na triagem
- [ ] Baixar ZIP move para o Arquivo
- [ ] `https://SEU-SITE/api/cron/limpeza` sem o cabeçalho de autorização responde 401
