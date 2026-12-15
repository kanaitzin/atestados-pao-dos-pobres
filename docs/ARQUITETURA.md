# Portal de Atestados — Jovem Aprendiz · Fundação Pão dos Pobres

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
| **Secretaria** (Lidiane e equipe) | Fila de triagem, aceitar, pedir correção ou recusar, filtrar, exportar, cadastrar aprendizes e turmas | — |
| **Educador** *(opcional, fase 2)* | Ver **que** o aluno tem ausência justificada em tal período | Ver o **arquivo** e o **CID/motivo** (mínimo privilégio) |
| **Admin** | Configurar cursos, turnos, empresas, tipos de documento e usuários | — |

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
| `turnos` | manhã / tarde / noite (enum) |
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

ACEITO + não retirado  = "Para retirar"
ACEITO + retirado_em   = "Arquivo"  (baixar ZIP move automaticamente; dá para devolver)
```

As 4 abas da secretaria são exatamente esses estados: **Triagem → Para retirar → Arquivo**, mais **Com o aprendiz**.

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
| Front + back | **Next.js na Vercel** | — (já combinado) |
| Banco | **Supabase Postgres (região São Paulo)** | Google Sheets: não tem controle de acesso por linha, quebra com concorrência e não tem integridade |
| Arquivos | **Supabase Storage, bucket privado** | Google Drive: compartilhamento fácil demais e vaza por link |
| Segurança de dados | **Row Level Security** no Postgres | Checagem só no código: um bug expõe tudo |
| Login da equipe | **Google (conta institucional)** + tabela de papéis | Senha própria |
| Login do aprendiz | **Código por e-mail (OTP)**, ver decisão em aberto D1 | Só nome: qualquer um envia em nome de outro |
| E-mail | **Resend** (comprovante, pedido de correção) | — |
| Upload | Compressão no navegador, PDF/JPG/PNG/HEIC, **até 5 MB por arquivo**, hash para detectar duplicado. Se passar, o aprendiz vê uma dica de como diminuir (IA, print da foto, foto em vez de PDF) | — |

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
- **Marca Pão dos Pobres:** logo em `public/brand/logo-pao-dos-pobres.png` (289×174, **pedir a versão vetorial SVG/PDF** para uso final).
  - Azul-marinho `#003262` (texto, cabeçalho, figura)
  - Azul `#005993` (coração, ações principais)
  - Fundo branco/cinza claro; acessibilidade WCAG AA.

---

## 8. Roteiro

| Fase | Entregas |
|---|---|
| **0 · Descoberta** ✅ | Responder às decisões em aberto, conseguir a logo e a lista real de cursos, turmas e empresas, protótipo clicável para validar com o Giovanni e a Lidiane |
| **1 · MVP** (em andamento: envio, triagem, retirada, arquivo e planilha prontos com dados fictícios. Faltam cadastros, importação e e-mail) | Cadastro de turmas e aprendizes (importação por planilha), envio com comprovante por e-mail, fila de triagem com status, filtros e exportação |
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
| D6 | Para onde vai depois da triagem? | **Área de retirada** com filtros (período, curso, turma, turno, empresa, tipo, prazo). Baixar em ZIP (pasta por turma, nomes padronizados, `resumo.csv`) **move para o Arquivo** |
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

**Pronto e testado de ponta a ponta (Playwright):**
- Aprendiz: entrar com CPF + nascimento, enviar (foto comprimida no navegador ou PDF), aviso de fora do prazo, comprovante com protocolo, "Meus envios", reenvio após correção, bloqueio de arquivo duplicado
- Secretaria: Triagem (visualizador com girar e zoom, aceitar / pedir correção com sugestões / recusar, seguir para o próximo), Para retirar (agrupado por turma, selecionar turma inteira, ZIP que move para o Arquivo), Arquivo (baixar de novo, devolver), planilha CSV com dias por mês
- Segurança: arquivo só com sessão (log de cada acesso), tipo real conferido pelos bytes, nomes por UUID, limite de tentativas no login

**Falta para produção:**
1. Adaptador de arquivos para **Supabase Storage** (bucket privado) e upload direto do navegador por URL assinada, porque a Vercel limita o corpo da requisição a 4,5 MB
2. **E-mail** (Resend): comprovante e aviso de correção
3. **Cadastros**: telas de turmas, empresas, tipos e aprendizes, e importação por planilha
4. Login da equipe com **Google**
5. Limite de tentativas persistente (hoje fica em memória)
6. Rotina de **retenção/expurgo** e política LGPD aprovada
