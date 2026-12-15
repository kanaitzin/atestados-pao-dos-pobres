# Portal de Atestados · Jovem Aprendiz · Fundação Pão dos Pobres

Canal direto **aprendiz → secretaria** para atestados e documentos de ausência.
Arquitetura e decisões: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md). Uso no dia a dia: [`docs/GUIA-SECRETARIA.md`](docs/GUIA-SECRETARIA.md).

## Rodar localmente

Requisitos: Node 22+.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Abra http://localhost:3000. Na primeira execução o sistema cria um banco local em `.data/` com **dados fictícios**:
os 16 cursos reais (manhã e tarde; Suporte em TI com 8 turmas), 140 aprendizes fictícios, 5 empresas fictícias e 130 envios.

| Quem | Onde | Login de teste |
|---|---|---|
| Aprendiz | `/` → Enviar meu atestado | CPF `123.456.789-09` · nascimento `10/05/2008` |
| Secretaria | `/equipe/entrar` | `secretaria@exemplo.org` · `atestados2026` |
| Administradora (equipe, auditoria, retenção) | `/equipe/entrar` | `admin@exemplo.org` · `atestados2026` |

Para recomeçar do zero:

```bash
npm run db:reset
```

## Testes

```bash
npm test
```

## Publicar

Passo a passo em [`docs/PUBLICAR.md`](docs/PUBLICAR.md) (Supabase, Resend, Vercel). Variáveis em `.env.example`.
Em dev, os e-mails ficam em `.data/emails.log`.

## Estrutura

```
src/lib/regras.ts         regras puras: CPF, prazo de 48h, dias por mês, tipo real do arquivo
src/lib/consultas.ts      listas e filtros da secretaria
src/lib/planilha.ts       leitura de CSV/XLSX e validação das linhas de aprendizes
src/lib/cadastros.ts      salvar aprendiz (com histórico) e importação em lote
src/lib/storage.ts        arquivos: pasta local (dev) ou Supabase Storage
src/lib/email.ts          e-mails: log local (dev) ou Resend
src/lib/db.ts             PGlite (dev) ou Postgres/Supabase (DATABASE_URL)
supabase/migrations/      schema SQL (o mesmo nos dois bancos)
src/app/                  telas (aprendiz em /aprendiz, secretaria em /equipe)
.claude/agents/           time de subagentes do projeto
```
