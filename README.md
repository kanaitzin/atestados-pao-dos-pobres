# Portal de Atestados · Jovem Aprendiz · Fundação Pão dos Pobres

Canal direto **aprendiz → secretaria** para atestados e documentos de ausência.
Arquitetura e decisões: [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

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
72 aprendizes, 8 turmas, 5 empresas e cerca de 96 envios.

| Quem | Onde | Login de teste |
|---|---|---|
| Aprendiz | `/` → Enviar meu atestado | CPF `123.456.789-09` · nascimento `10/05/2008` |
| Secretaria | `/equipe/entrar` | `secretaria@exemplo.org` · `atestados2026` |

Para recomeçar do zero:

```bash
npm run db:reset
```

## Testes

```bash
npm test
```

## Estrutura

```
src/lib/regras.ts         regras puras: CPF, prazo de 48h, dias por mês, tipo real do arquivo
src/lib/consultas.ts      listas e filtros da secretaria
src/lib/db.ts             PGlite (dev) ou Postgres/Supabase (DATABASE_URL)
supabase/migrations/      schema SQL (o mesmo nos dois bancos)
src/app/                  telas (aprendiz em /aprendiz, secretaria em /equipe)
.claude/agents/           time de subagentes do projeto
```
