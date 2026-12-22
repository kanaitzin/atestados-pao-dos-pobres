# Portal de Atestados, Jovem Aprendiz · Fundação Pão dos Pobres

> Documento de arquitetura · v0.2 · 15/12/2026
> Status: **decisões principais tomadas · MVP rodando com dados fictícios**

---

## 1. O problema

**Hoje:** aprendiz → e-mail para o educador → educador reencaminha para a secretaria → secretaria faz a triagem à mão.

**Problemas:**
- O educador vira intermediário de um documento que é responsabilidade do aprendiz.
- O atestado médico (dado de saúde) passa por várias caixas de e-mail, o que é um risco pela LGPD.
- A secretaria recebe tudo sem padrão: nome escrito de várias formas, arquivos sem nome, sem saber a turma nem o período.
- Ninguém tem um "comprovante de entrega", então o aprendiz não sabe se o atestado chegou.

**Objetivo:** um canal **direto aprendiz → secretaria**, com dados já estruturados, comprovante de envio e uma fila de triagem com filtros.

---

## 2. O que aprendemos com o sistema de referência (prints enviados)

O sistema que mandaram (ChatGPT site + Google Sheets + Drive) resolve o básico, mas a planilha mostra problemas que **não podemos repetir**:

| Sintoma na planilha/Drive | Causa raiz | Como resolvemos |
|---|---|---|
| Mesmo aluno escrito de 2 a 3 formas (maiúsculas, acento, nome abreviado) | Nome é **texto livre** | Aprendiz **pré-cadastrado**. Ele se identifica e o nome vem do cadastro |
| "Outros" usado para *comprovante de vacina*, *atestado de comparecimento*, *audiência* | Lista de tipos incompleta | Tipos de documento **configuráveis** pela secretaria, mais "Outros" com descrição |
| Campo "Outros" com mensagem ("Boa tarde, já comecei a…") | Não há campo para observação | Campo **Observação** separado do tipo |
| Colunas "Mês de início" e "Ano de início" | Redundância com as datas | Mês e ano são **calculados** a partir das datas |
| Atestado de 30/10 a 01/11 entra só em outubro | Período que cruza meses | Relatórios **dividem os dias por mês** |
| `ARTHUR_LIBIO_11_2026_ESCOLAR.jpg` duas vezes | Nome do arquivo = chave | Arquivo guardado por **ID único**, nome bonito só no download |
| Fotos de 3 a 4 MB | Foto do celular sem tratamento | **Compressão no navegador** antes do upload |
| Sem status | Planilha é só registro | **Fluxo de triagem** com status e histórico |

---

## 3. Atores e o que cada um faz

| Ator | Pode | Não pode |
|---|---|---|
| **Aprendiz** | Enviar documento, ver **os próprios** envios e status, reenviar quando a secretaria pedir correção | Ver dados de outro aprendiz |
| **Secretaria** (Lidiane e equipe) | Fila de triagem, aceitar, pedir correção ou recusar, filtrar, exportar, cadastrar aprendizes e turmas | Não se aplica |
| **Educador** *(opcional, fase 2)* | Ver **que** o aluno tem ausência justificada em tal período | Ver o **arquivo** e o **CID/motivo** (mínimo privilégio) |
| **Admin** | Configurar cursos, turnos, empresas, tipos de documento e usuários | Não se aplica |

---

## 4. Modelo de domínio (o coração do sistema)

A turma "Adm GHC manhã" na verdade **junta três conceitos**: curso (Administração), empresa (GHC) e turno (manhã). Se guardarmos só o texto, um dia "Adm GHC manhã 2027/1" vira um problema. Por isso vamos separar.

```
Programa (Jovem Aprendiz, futuros programas)
 └── Curso (Administração, Nutrição, Manutenção…)
      └── Turma  = Curso + Turno + Ciclo/ano (+ Empresa, quando a turma é dedicada)
           └── Matrícula  = Aprendiz em uma Turma, com início e fim
                └── Aprendiz ── Contrato ── Empresa (GHC, Zaffari…)

Envio (Atestado/Documento)
 ├── aprendiz, matrícula (turma no momento do envio)
 ├── tipo de documento (configurável)
 ├── data início / data fim  (mês e ano são derivados)
 ├── observação
 ├── 1..N arquivos (frente e verso, várias páginas)
 ├── status + histórico de triagem
 └── protocolo legível (ex.: ATS-2026-000123)
```

### Tabelas (Postgres)

| Tabela | Campos principais |
|---|---|
| `programas` | id, nome, ativo |
| `cursos` | id, programa_id, nome, sigla |
| `empresas` | id, nome, cnpj, ativo |
| `turnos` | manhã / tarde (todos os cursos têm os dois turnos) |
| `turmas` | id, curso_id, turno, empresa_id (nullable), ciclo, nome_exibicao, data_inicio, data_fim, ativa |
| `aprendizes` | id, nome_completo, nome_social, cpf (único), data_nascimento, email, telefone, ativo |
| `matriculas` | id, aprendiz_id, turma_id, data_inicio, data_fim |
| `contratos` | id, aprendiz_id, empresa_id, data_inicio, data_fim |
| `tipos_documento` | id, nome, exige_periodo, exige_descricao, ativo, ordem |
| `envios` | id, protocolo, aprendiz_id, matricula_id, tipo_id, descricao_outros, data_inicio, data_fim, observacao, status, criado_em |
| `arquivos` | id, envio_id, storage_path, mime, tamanho, sha256, paginas |
| `eventos_triagem` | id, envio_id, de_status, para_status, motivo, usuario_id, em |
| `usuarios_equipe` | id, email, nome, papel (secretaria / educador / admin) |
| `log_acesso` | quem abriu qual arquivo e quando (exigência da LGPD) |

**Tipos de documento iniciais:** Atestado médico, Declaração de comparecimento, Escolar, Serviço militar, Comprovante de vacinação, Audiência/Justiça, Outros (com descrição).

### Máquina de status

```
                    ┌──────────── Com o aprendiz ────────────┐
ENVIADO ──► ACEITO  │  CORRECAO ──(aprendiz reenvia)──► ENVIADO │
   │                │  RECUSADO (motivo obrigatório)            │
   └──────────────► └───────────────────────────────────────────┘

ACEITO + não retirado  = "Aceitos"             (endereço /equipe/retirada)
ACEITO + retirado_em   = "Enviados à empresa"  (endereço /equipe/arquivo; baixar passa automaticamente; dá para voltar)
```

As 4 abas da secretaria são exatamente esses estados: **Triagem → Aceitos → Enviados à empresa**, mais **Com o aprendiz**.

Cada transição gera um `evento_triagem`, que dá uma trilha de auditoria completa.

---

## 5. Arquitetura técnica

```
 Aprendiz (celular)            Secretaria (desktop)
        │                              │
        ▼                              ▼
 ┌─────────────────────────────────────────────┐
 │  Next.js (App Router) · Vercel              │
 │  /enviar  /meus-envios   /painel  /admin    │
 │  Server Actions + validação Zod             │
 └──────────────┬──────────────────────────────┘
                │
   ┌────────────┼──────────────┬───────────────┐
   ▼            ▼              ▼               ▼
 Supabase     Supabase       Resend         (fase 2)
 Postgres     Storage        e-mail de      exportação
 + RLS        bucket         comprovante    Sheets/XLSX
 sa-east-1    PRIVADO
 (São Paulo)  URLs assinadas 60s
```

### Decisões e por quê

| Decisão | Escolha | Alternativa descartada |
|---|---|---|
| Front + back | **Next.js na Vercel** | Já combinado |
| Banco | **Supabase Postgres (região São Paulo)** | Google Sheets: não tem controle de acesso por linha, quebra com concorrência e não tem integridade |
| Arquivos | **Supabase Storage, bucket privado** | Google Drive: compartilhamento fácil demais e vaza por link |
| Segurança de dados | **Row Level Security** no Postgres | Checagem só no código: um bug expõe tudo |
| Login da equipe | **Google (conta institucional)** + tabela de papéis | Senha própria |
| Login do aprendiz | **Código por e-mail (OTP)**, ver decisão em aberto D1 | Só nome: qualquer um envia em nome de outro |
| E-mail | **Resend** (comprovante, pedido de correção) | Não se aplica |
| Upload | **Direto do celular para o Storage** com URL de uso único; compressão no navegador, PDF/JPG/PNG/HEIC, **até 5 MB por arquivo**, hash para detectar duplicado. Se passar, o aprendiz vê uma dica de como diminuir (IA, print da foto, foto em vez de PDF) | Não se aplica |

### Rotas

| Rota | Quem | O quê |
|---|---|---|
| `/` | público | Página inicial com a marca e o botão "Enviar atestado" |
| `/entrar` | aprendiz | Identificação (CPF + código por e-mail) |
| `/enviar` | aprendiz | Formulário em 3 passos: tipo → período → arquivo → revisar |
| `/meus-envios` | aprendiz | Lista com status e reenvio |
| `/painel` | secretaria | Fila de triagem, filtros (turma, curso, empresa, período, tipo, status) |
| `/painel/envio/[id]` | secretaria | Visualizador do documento lado a lado com os dados e ações |
| `/painel/relatorios` | secretaria | Ausências por turma, empresa e mês, exportação XLSX/CSV |
| `/admin/*` | admin | Cursos, turmas, empresas, tipos, aprendizes (importação por planilha) |

---

## 6. LGPD: não é opcional

Atestado médico é **dado pessoal sensível** (art. 11) e muitos aprendizes são **menores de idade** (art. 14).

- **Base legal:** cumprimento de obrigação legal/regulatória trabalhista (art. 11, II, a). Validar com o jurídico/DPO da Fundação.
- **Minimização:** não pedimos o CID. Se vier no documento, quem vê é só a secretaria.
- **Acesso:** arquivos só por URL assinada de curta duração, e cada visualização fica no `log_acesso`.
- **Educador** não vê o arquivo.
- **Retenção:** definir o prazo (ex.: fim do contrato + 5 anos, prazo trabalhista) e criar um job de expurgo.
- **Aviso no envio:** texto curto e claro dizendo para que o documento é usado e quem tem acesso.
- **Dados no Brasil:** Supabase em `sa-east-1`.
- **Nada de dados reais** em ambiente de teste nem em protótipos.

---

## 7. Experiência (diretrizes para o design)

- **Aprendiz = celular, pressa, 15 a 24 anos.** Fluxo de 3 passos, botões grandes, câmera direto do formulário, linguagem simples ("Seu atestado chegou! Protocolo ATS-2026-000123").
- **Secretaria = desktop, volume.** Fila estilo inbox, atalhos de teclado (A = aceitar, C = pedir correção), visualizador de imagem/PDF com zoom e rotação, filtros que ficam salvos.
- **Aparência:** 13 temas de cor por variável CSS (`src/app/temas.css`), escolhidos no botão do alto e guardados no aparelho. Documentos, e-mails e impressão usam sempre as cores da Fundação. A logo das telas (`public/brand/marca.svg`) é pintada na cor do tema. Detalhes em `CONTINUAR.md`.
- **Marca Pão dos Pobres:** logo redesenhada em vetor a partir da imagem enviada (289×174): `public/brand/logo-pao-dos-pobres.svg` e o símbolo `simbolo-pao-dos-pobres.svg`, com as cores originais #005993 e #003262. Os ícones do celular saem do símbolo. A imagem original fica em `logo-pao-dos-pobres.png`. Se a comunicação tiver o arquivo oficial em vetor, basta trocar os SVGs.
  - Azul-marinho `#003262` (texto, cabeçalho, figura)
  - Azul `#005993` (coração, ações principais)
  - Fundo branco/cinza claro; acessibilidade WCAG AA.

---

## 8. Roteiro

| Fase | Entregas |
|---|---|
| **0 · Descoberta** ✅ | Responder às decisões em aberto, conseguir a logo e a lista real de cursos, turmas e empresas, protótipo clicável para validar com o Giovanni e a Lidiane |
| **1 · MVP** (pronto e testado com dados fictícios: envio, triagem, retirada, arquivo, listas, cadastros, importação, equipe, auditoria e retenção. Falta testar o e-mail e o Google com as contas da Fundação) | Cadastro de turmas e aprendizes (importação por planilha), envio com comprovante por e-mail, fila de triagem com status, filtros e exportação |
| **2 · Operação** | Relatórios por mês e empresa, visão do educador, lembretes, migração do histórico |
| **3 · Evolução** | WhatsApp, indicadores (dataviz), outros programas da Fundação |

---

## 9. Decisões

| # | Pergunta | Decisão (15/12) |
|---|---|---|
| D1 | Como o aprendiz se identifica? | **CPF + data de nascimento**, com limite de tentativas (8 a cada 15 min). Sessão de 2h |
| D2 | Lista de aprendizes | Existe. **MVP com dados fictícios**, e a importação da lista real vem depois |
| D3 | Empresa é da turma ou do aprendiz? | Há mais empresas. Modelo flexível: a turma *pode* ter empresa, e o aprendiz tem **contrato** com empresa. Hoje com dados fictícios |
| D4 | Prazo | **48h da data do atestado**: entregue até a data de início + 2 dias (fuso de Porto Alegre). Fora do prazo **não bloqueia**, mas fica marcado |
| D5 | Ausência no curso ou na empresa? | **Nos dois.** Um envio vale para ambos |
| D6 | Para onde vai depois da triagem? | **Área de retirada** com filtros (período, curso, turma, turno, empresa, tipo, prazo). Baixar em ZIP (pasta por turma, nomes padronizados, `resumo.csv`) **passa para Enviados à empresa** |
| D7 | Login da equipe | MVP com e-mail e senha. Produção: Google Workspace institucional *(a confirmar)* |
| D8 | Contas Vercel/Supabase | *Em aberto*: precisam ser da Fundação, não pessoais |
| D9 | Migração do histórico | *Em aberto* |
| D10 | Retenção e DPO | *Em aberto* |

---

## 10. Time do projeto (subagentes em `.claude/agents/`)

| Agente | Papel | Entra em |
|---|---|---|
| `arquiteto-software` | Modelo de domínio, regras e ADRs | Fase 0, revisões |
| `analista-negocios-dp` | Rotina da secretaria, prazos, relatórios, histórias de usuário | Fase 0 |
| `web-designer-senior` | Fluxos, telas, design system com a marca | Fases 0 e 1 |
| `engenheiro-senior` | Implementação Next.js + Supabase | Fase 1 em diante |
| `especialista-lgpd-seguranca` | Revisão de privacidade e segurança (não edita) | Antes de cada publicação |
| `qa-acessibilidade` | Testes e2e e WCAG | Depois de cada entrega |

## 11. Skills que vamos usar

| Skill | Para quê |
|---|---|
| `frontend-design` | Criar as telas com identidade própria |
| `ui-design-review` (review / polish / compare) | Revisar e polir telas, comparar com produtos de referência |
| `run` | Subir o app e testar no navegador |
| `security-review` e `code-review` | Revisar antes de cada deploy |
| `xlsx` | Importar a lista de aprendizes e turmas, exportar relatórios |
| `google-workspace` | Ler a planilha/Drive atuais para migração (se aprovado) |
| `dataviz` | Painel de indicadores (fase 3) |
| Artifacts (claude.ai) | Protótipo clicável para validar com o Giovanni e a Lidiane |

## 12. Estado da implementação (15/12/2026)

**Pronto e testado de ponta a ponta (Playwright, banco local com dados fictícios):**
- **Aprendiz:** entrar com CPF + nascimento, enviar (foto comprimida no navegador ou PDF, até 5 MB, com dica quando passa do limite), barra de progresso, aviso de fora do prazo, comprovante com protocolo, "Meus envios", reenvio após correção, bloqueio de arquivo duplicado.
- **Upload direto:** o celular pede uma URL de uso único (`/api/uploads`), sobe cada arquivo direto e manda só um JSON pequeno (~260 bytes) para `/api/envios`. O servidor relê cada arquivo e confere tamanho e tipo real. Isso resolve o limite de 4,5 MB da Vercel. Arquivos abandonados são apagados por um cron diário.
- **Secretaria:** Triagem (visualizador, aceitar / pedir correção / recusar, próximo da fila), Aceitos (por turma ou por empresa, baixar e passar para Enviados à empresa), Enviados à empresa (baixar de novo, voltar). Miniatura com olhinho em todas as listas (foto ou primeira página do PDF) e prévia com todos os arquivos do envio juntos, com Aceitar, Pedir correção e Recusar na Triagem. Ordens: nome (A a Z), data do atestado, por empresa com nomes A a Z e por empresa pela data (blocos por empresa na tela e nos documentos). Lista em Excel, Word e PDF no padrão ABNT com o logo (`src/lib/documentos/`) e CSV para integrações.
- **Relatórios com os documentos (20/12/2026)** (`src/lib/documentos/pacote.ts`):
  - **PDF completo:** relação, depois a ficha e a folha de cada documento (imagens encaixadas, PDFs com as páginas originais copiadas por `pdf-lib`).
  - **Word completo e Excel completo:** ZIP com o arquivo, a pasta `anexos/` com os originais e um `LEIA-ME.txt`. O Word tem uma seção em pé por envio (ficha, link relativo para o original e a imagem de cada página). O Excel tem a aba Atestados com as colunas "Folha" (link interno) e "Arquivo original" (link relativo) e a aba Documentos com as imagens.
  - PDFs viram imagem no servidor com `@hyzyla/pdfium` (WASM, MIT, precisa de Node 22+), até 6 páginas por documento; fotos são giradas e reduzidas com `sharp` (`anexos.ts`, `paginas-pdf.ts`). As miniaturas (`/api/arquivos/[id]?miniatura`) usam os mesmos dois.
  - Limite de 300 documentos por vez. Na Vercel, a resposta passa de 4,5 MB: o arquivo vai para o bucket privado `exportacoes` (criado sozinho na primeira vez), o navegador baixa por um link assinado de 10 minutos e o arquivo, com mais de 30 minutos, é apagado na próxima exportação, quando alguém da equipe abre uma tela ou na limpeza diária (`entrega.ts`, `storage.ts`, `layout.tsx` do painel). Cada documento que sai num relatório entra no `log_acesso`.
- **Relatório mensal por empresa (22/12/2026):** `/equipe/relatorio`, com as contas em `src/lib/relatorio-mensal.ts` (sem banco, com testes) e os documentos em `src/lib/documentos/mensal.ts`. Um arquivo por empresa (ZIP), o de uma empresa só ou um resumo sem nomes. Só documentos aceitos, dias corridos dentro do mês, dia repetido do mesmo aprendiz conta uma vez.
- **Desenho dos relatórios (22/12/2026):** `relatorio.ts` e `mensal.ts` montam o conteúdo (números em destaque, detalhes, colunas, notas, rodapé e uma versão com valores para a planilha) e `pdf.ts`, `docx.ts` e `xlsx.ts` só desenham. `medidas.ts` calcula a largura das colunas para o PDF e o Word (protocolo, datas e prazo nunca quebram). A última linha, o total, a fonte e as notas ficam na mesma folha.
- **Quando algo falha:** `useAcao` e `FormAcao` mostram a falha no próprio formulário e guardam o que foi digitado; `Navegacao` mostra "Carregando…" e segura o clique sem internet; `useErroDeTela` recarrega a página sozinha, uma vez, quando o site foi atualizado com a aba aberta; `global-error.tsx` é o último recurso. Tudo conferido em `testes/e2e/erros.js`.
- **Cadastros:** aprendizes (com histórico de turma e empresa), turmas (nome sugerido no padrão), empresas, cursos, tipos de documento e **importação de planilha** (.xlsx ou .csv) com prévia linha a linha. A importação recupera zeros à esquerda do CPF, aceita datas em vários formatos e casa a turma mesmo com escrita diferente (sem acento ou caixa).
- **E-mails:** comprovante, correção, recusa e um lembrete 2 dias depois da correção pedida (`lembretes.ts`, cron das 10h), **sem o tipo do documento nem datas** (só protocolo, situação e link).
- **Segurança:** arquivo só com sessão (log de cada acesso), tipo real pelos bytes, nomes por UUID, limite de tentativas no login e de uploads por hora, RLS ligado em todas as tabelas.

- **Equipe e acesso (rodada 3):** login com **Google** (OpenID Connect com PKCE, `state` e `nonce`, assinatura do token conferida, e-mail verificado e domínio institucional obrigatórios). Papéis **secretaria** e **administradora**. A administradora gerencia a equipe (com ou sem senha), e desativar alguém derruba a sessão aberta. O login por senha responde igual para e-mail inexistente, senha errada e conta só-Google, para não revelar quem é da equipe. As tentativas de login ficam no banco (valem entre servidores).
- **Auditoria:** quem baixa o relatório mensal ou uma lista sem documentos também fica registrado (`download`); toda criação e alteração de cadastro (aprendiz, turma, empresa, curso, tipo, equipe, importação) guarda quem, quando, o antes e o depois. A tela **Cadastros > Auditoria** (admin) filtra por tipo, e cada aprendiz mostra "Alterações no cadastro". O hash de senha nunca é gravado: só aparece "senha trocada/removida".
- **Retenção (LGPD):** `RETENCAO_MESES` define o prazo contado do fim do afastamento. O expurgo apaga os arquivos, as observações e os motivos de correção, e mantém protocolo, aprendiz, turma, tipo, datas e situação. Prévia com contagem, confirmação obrigatória, registro na auditoria e opção de rodar no cron. Envios aguardando triagem nunca são apagados. Desligado por padrão.
- **Cursos e turmas reais:** os 16 cursos do guia de captação. Todos têm turma de manhã e de tarde; Suporte em TI tem 8 turmas (TI 1, 2, 3 e Canoas, nos dois turnos). O turno da noite saiu das telas.

- **Celular do aprendiz:** o site pode ser instalado na tela inicial (manifesto, ícone com o coração da logo), com uma dica em "Meus envios".
- **Acessibilidade:** revisão automática (axe-core, WCAG 2.1 AA) em 25 telas do aprendiz e da secretaria, com zero problemas.
- **Revisão de segurança:** a chave das sessões é obrigatória (32+ caracteres) fora do computador de desenvolvimento, mesmo com o modo demonstração ligado. O login conta só as tentativas erradas: 8 em 15 minutos e 20 por dia para cada CPF ou e-mail (a data de nascimento tem poucas combinações), e 60 em 15 minutos por rede, alto o bastante para uma turma no mesmo Wi-Fi. Planilhas CSV neutralizam fórmulas mesmo em campos com `;`. Cabeçalhos HSTS e CSP básica.
- **Verificação automática:** `.github/workflows/verificar.yml` roda tipos, testes, `npm audit` e build a cada push, sem segredos nem dados reais.

- **Divulgação:** tela da equipe com cartaz A4 para imprimir (QR code para o endereço do site) e mensagem pronta para o WhatsApp das turmas. Guia de uso em `docs/GUIA-SECRETARIA.md`.
- **Testado no Postgres de verdade:** todos os roteiros rodaram também contra um PostgreSQL 16 com as migrations aplicadas por SQL, como no Supabase, e há um ensaio do primeiro dia com o banco só com `supabase/dados-iniciais.sql`. As credenciais de demonstração só aparecem quando os dados fictícios existem, nunca na produção da Vercel. A verificação do GitHub aplica as migrations num Postgres 17.

**Testes:** 26 testes de unidade (Vitest). Os roteiros no navegador ficam em `testes/e2e/` e rodam com um comando só: `npm run e2e`.
Os roteiros cobrem:
- aprendiz e secretaria;
- upload direto, cadastros e importação;
- equipe, Google (com servidor falso), auditoria e retenção;
- limite de 5MB;
- acessibilidade com axe;
- segurança.

O ensaio do primeiro dia usa o banco vazio, com `dados-iniciais.sql` e a admin cadastrada por SQL. Todos passam no PGlite, no Postgres de verdade e com o Storage do Supabase simulado. O GitHub roda os roteiros com Postgres 17 a cada push.

**Testado num Supabase de verdade (site de demonstração, 16/12/2026):** banco montado sozinho, Storage com envio direto pelo celular e abertura dos arquivos na triagem.

**Escrito, mas ainda não testado contra contas reais:** envio pelo Resend e login com o Google de verdade (ver `docs/PUBLICAR.md`).

**Falta decidir (não é código):**
1. Prazo de retenção com o encarregado de dados (DPO) e revisão do aviso de privacidade em `/privacidade` (rascunho de 18/12/2026; os trechos entre colchetes dependem da Fundação)
2. ~~A dica de "usar uma IA para diminuir a imagem"~~ — resolvido em 18/12/2026: a dica saiu. Agora a tela sugere o print ou o editor do próprio celular e avisa para não mandar o atestado a aplicativos de terceiros
3. Contas da Fundação na Vercel, no Supabase, no Resend e no Google Cloud
4. Lista real de empresas e planilha de aprendizes para a importação
