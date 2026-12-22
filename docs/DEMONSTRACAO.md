# Site de demonstração (dados fictícios)

Serve para apresentar o sistema e conseguir a aprovação. Não serve para receber atestados de verdade.
Tudo nele é inventado: aprendizes, empresas e atestados. As telas **não** avisam isso (a faixa do alto saiu em 22/12/2026, a pedido do usuário): quem apresentar precisa dizer para não mandar documentos reais.

São duas contas gratuitas e cerca de 15 minutos. Dá para entrar nas duas com a conta do GitHub.
Depois da aprovação, o site de verdade usa contas **da Fundação** (ver `PUBLICAR.md`), e este pode ser apagado.

## 1. Supabase (banco e arquivos)

1. Entre em supabase.com, clique em **Start your project** e entre com o GitHub.
2. Crie um projeto:
   - Nome: `atestados-demonstracao`.
   - Senha do banco: clique em **Generate a password** e **copie a senha**. Você vai usá-la no passo 4.
   - Região: **South America (São Paulo)**.
3. Espere o projeto ficar pronto, cerca de 2 minutos.
4. Pegue a ligação com o banco:
   1. Clique em **Connect** no topo.
   2. Escolha **Session pooler** e copie o endereço. Ele começa com `postgresql://postgres.` e tem `pooler.supabase.com:5432`.
      Não use o Transaction pooler (porta 6543) por enquanto: no site de demonstração, a conexão por ele travou (veja `docs/CONTINUAR.md`).
   3. Troque `[YOUR-PASSWORD]` pela senha do passo 2.

   Isso é o `DATABASE_URL`.
5. Em **Project Settings > Data API**, copie a **URL** do projeto. Isso é o `SUPABASE_URL`.
6. Em **Project Settings > API Keys**, copie a chave secreta. Ela aparece como `service_role` ou como "secret key". Isso é o `SUPABASE_SERVICE_ROLE_KEY`.

Não precisa rodar nenhum SQL: o próprio sistema monta as tabelas, o bucket e os dados fictícios na primeira visita.

## 2. Vercel (o site)

1. Entre em vercel.com, clique em **Sign Up**, escolha o plano **Hobby** e entre com o GitHub.
2. Clique em **Add New > Project** e importe o repositório `atestados-pao-dos-pobres`.
   Se ele não aparecer, clique em **Adjust GitHub App Permissions** e libere o repositório.
3. Antes de clicar em Deploy, abra **Environment Variables** e cadastre estas cinco:

   | Nome | Valor |
   |---|---|
   | `DEMONSTRACAO` | `true` |
   | `DATABASE_URL` | o endereço do passo 1.4, com a senha |
   | `SUPABASE_URL` | a URL do passo 1.5 |
   | `SUPABASE_SERVICE_ROLE_KEY` | a chave do passo 1.6 |
   | `SESSION_SECRET` | uma frase longa e inventada, com mais de 40 letras, sem espaços (ex.: `pao-dos-pobres-demo-` + letras aleatórias) |

4. Clique em **Deploy** e espere cerca de 2 minutos. O endereço do site aparece no fim, algo como `https://atestados-pao-dos-pobres.vercel.app`.
5. Abra o site **uma vez e espere até 1 minuto**. Nessa primeira visita ele monta o banco e envia os 130 atestados fictícios. Depois disso fica rápido.

## 3. Testar

Os logins de teste aparecem nas próprias telas de entrada:

| Quem | Onde | Login |
|---|---|---|
| Aprendiz | `/entrar` | CPF 123.456.789-09, nascimento 10/05/2008 |
| Secretaria | `/equipe/entrar` | secretaria@exemplo.org, senha atestados2026 |
| Administradora | `/equipe/entrar` | admin@exemplo.org, senha atestados2026 |

Roteiro sugerido para a apresentação:
1. **Celular, como aprendiz:**
   - entre;
   - mande uma foto qualquer (de um papel em branco, não de um atestado real);
   - veja o comprovante.
2. **Computador, como secretaria:**
   - abra **Triagem**;
   - aceite o envio que acabou de chegar;
   - vá em **Aceitos**, filtre por turma e turno e baixe o ZIP;
   - veja que ele foi para **Enviados à empresa**.
3. **Como administradora:**
   - veja **Cadastros** (cursos, turmas, empresas, equipe);
   - veja a **Auditoria**;
   - veja a **Divulgação**, com o cartaz e o QR code.

## Bom saber

- **E-mails:** sem conta no Resend, os e-mails de comprovante não são enviados. Na demonstração isso não atrapalha, porque o comprovante aparece na tela.
- **Login com Google:** fica de fora da demonstração, porque precisa da conta Google da Fundação.
- **Projeto parado:** o Supabase gratuito pausa o projeto depois de uma semana sem uso. Para voltar, clique em **Restore** no painel do Supabase.
- **Recomeçar com dados fictícios novos:** quando os exemplos de `src/lib/seed.ts` mudam, aumente `VERSAO_DADOS_DEMONSTRACAO`
  em `src/lib/db.ts` e publique. Na primeira visita depois disso (leva cerca de 1 minuto), o site de demonstração apaga os dados e os
  arquivos e cria os exemplos novos, uma vez só. Só funciona com `DEMONSTRACAO=true`; o site de verdade nunca faz isso.
- **Recomeçar do zero à mão** (se o automático não bastar):
  1. No Supabase, em **SQL Editor**, rode `drop schema public cascade; create schema public;`.
  2. Em **Storage**, esvazie o bucket `atestados`.
  3. Abra o site de novo.
- **Testar na sua máquina, sem conta nenhuma:** veja o README.
