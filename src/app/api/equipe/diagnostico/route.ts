import { NextResponse } from "next/server";
import { equipeAtual } from "@/lib/sessao";
import { enderecoDoBanco, modoTransacao } from "@/lib/endereco-banco";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

const porta = (url: string) => url.match(/@[^/?]+:(\d+)(?=[/?]|$)/)?.[1] ?? "padrão";

/**
 * Diagnóstico da ligação com o banco, só para a equipe logada. Nunca mostra o endereço nem a senha.
 * GET: em que porta o site está ligado agora.
 * GET ?testar=transacao: abre uma ligação à parte pelo Transaction pooler (porta 6543), roda as consultas
 * que o login usa e fecha. Não muda a ligação que o site usa.
 * GET ?conexoes=1: quantas conexões estão abertas no banco, por programa, situação e tempo parada (sem dados de ninguém).
 */
export async function GET(req: Request) {
  const u = await equipeAtual();
  if (!u) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({ banco: "local (PGlite)" });
  const atual = { porta: porta(url), modo: modoTransacao(url) ? "transação" : "sessão" };
  const params = new URL(req.url).searchParams;
  if (params.get("conexoes") === "1") {
    const conexoes = await query(`
      select coalesce(nullif(application_name, ''), '(sem nome)') as programa, usename as usuario, coalesce(state, '-') as situacao,
             count(*)::int as quantas,
             max(extract(epoch from now() - state_change))::int as parada_ha_s,
             max(extract(epoch from now() - backend_start))::int as aberta_ha_s
        from pg_stat_activity
       where backend_type = 'client backend'
       group by 1, 2, 3 order by quantas desc`);
    const [lim] = await query<{ max: string; idle: string }>(`select current_setting('max_connections') as max, current_setting('idle_session_timeout') as idle`);
    return NextResponse.json({ atual, limite_do_banco: lim, conexoes });
  }
  if (params.get("testar") !== "transacao") return NextResponse.json({ atual });

  const alvo = enderecoDoBanco(url, false);
  if (alvo === url && !modoTransacao(url)) return NextResponse.json({ atual, teste: "endereço não é do pooler do Supabase" });
  const { default: postgres } = await import("postgres");
  const sql = postgres(alvo, { ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(alvo) ? false : "require", prepare: false, max: 1, idle_timeout: 1, connect_timeout: 10 });
  const passos: { passo: string; ok: boolean; ms: number; detalhe?: string }[] = [];
  const passo = async (nome: string, fn: () => Promise<unknown>) => {
    const t0 = Date.now();
    try {
      const r = await fn();
      passos.push({ passo: nome, ok: true, ms: Date.now() - t0, detalhe: JSON.stringify(r).slice(0, 80) });
    } catch (e) {
      const err = e as { code?: string; message?: string };
      passos.push({ passo: nome, ok: false, ms: Date.now() - t0, detalhe: `${err.code ?? ""} ${err.message ?? String(e)}`.trim().slice(0, 200) });
    }
  };
  await passo("conectar", () => sql`select 1 as ok`);
  await passo("consulta com parâmetro (como no login)", () => sql.unsafe("select count(*)::int as n from usuarios_equipe where email = $1 and ativo", ["diagnostico@exemplo.org"]));
  await passo("data", () => sql.unsafe("select current_date as hoje"));
  await passo("transação", () => sql.begin((t) => t.unsafe("select count(*)::int as n from cursos")));
  await passo("várias consultas juntas", () => Promise.all(Array.from({ length: 5 }, (_, i) => sql.unsafe("select $1::int as i", [i]))));
  await sql.end({ timeout: 2 }).catch(() => {});
  return NextResponse.json({ atual, teste: { porta: porta(alvo), passos } });
}
