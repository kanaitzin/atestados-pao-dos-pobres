import "server-only";
import { query, transacao } from "./db";
import { avisarLembrete, podeEnviarEmail } from "./email";
import { HOJE_SQL } from "./regras";

/** Dias entre o pedido de correção e o lembrete, contados no calendário de Porto Alegre. */
export const DIAS_LEMBRETE = 2;
/** Pedido mais antigo que isso não recebe lembrete: na estreia, ninguém é cobrado por algo de meses atrás. */
const DIAS_MAXIMO = 30;
/** Por dia. O que passar disso fica para o dia seguinte (o plano gratuito do Resend envia 100 por dia). */
const LOTE = 80;
/** O Resend aceita poucos pedidos por segundo. */
const PAUSA_MS = 600;

/**
 * Um lembrete por pedido de correção, para quem ainda não reenviou. Se a secretaria pedir correção de novo
 * no mesmo envio, vale outro lembrete. O evento é gravado ANTES do e-mail: se a rotina for chamada duas vezes
 * ao mesmo tempo, ninguém recebe em dobro. Se o e-mail falhar, o evento sai e o dia seguinte tenta de novo.
 */
export async function enviarLembretes() {
  if (!podeEnviarEmail()) return { enviados: 0, falhas: 0, aviso: "envio de e-mail não configurado (RESEND_API_KEY)" };
  const reservados = await transacao(async (q) => {
    await q("select pg_advisory_xact_lock(2026122201)");
    return q<{ id: string; envio_id: string }>(
      `insert into eventos (envio_id, tipo)
       select e.id, 'lembrete' from envios e join aprendizes a on a.id = e.aprendiz_id
        where e.status = 'correcao' and e.expurgado_em is null and a.ativo and coalesce(a.email, '') <> ''
          and (e.triado_em at time zone 'America/Sao_Paulo')::date between ${HOJE_SQL} - ${DIAS_MAXIMO} and ${HOJE_SQL} - ${DIAS_LEMBRETE}
          and not exists (select 1 from eventos ev where ev.envio_id = e.id and ev.tipo = 'lembrete' and ev.em >= e.triado_em)
        order by e.triado_em limit ${LOTE}
       returning id, envio_id`);
  });

  let enviados = 0, seguidas = 0;
  const falharam: string[] = [];
  for (const r of reservados) {
    // Três falhas seguidas: o serviço de e-mail está fora do ar, não adianta insistir hoje
    const ok = seguidas < 3 && (await avisarLembrete(r.envio_id).catch(() => false));
    if (ok) { enviados++; seguidas = 0; } else { falharam.push(r.id); seguidas++; }
    if (process.env.RESEND_API_KEY && seguidas < 3) await new Promise((f) => setTimeout(f, PAUSA_MS));
  }
  if (falharam.length) await query("delete from eventos where id = any($1::uuid[])", [falharam]);
  return { enviados, falhas: falharam.length };
}
