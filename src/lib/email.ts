import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { query } from "./db";

/**
 * E-mails para o aprendiz. Regra de privacidade: NUNCA colocar o tipo do documento,
 * datas ou qualquer dado de saúde no e-mail. Só protocolo, situação e link.
 *  - RESEND_API_KEY definido → envia pelo Resend
 *  - sem chave (dev) → grava em .data/emails.log
 */
type Email = { para: string; assunto: string; texto: string; html: string };

const APP_URL = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Na Vercel sem RESEND_API_KEY nada sai de verdade (site de demonstração). */
export const podeEnviarEmail = () => !!process.env.RESEND_API_KEY || !process.env.VERCEL;

/** Passa pela entrada: a sessão do aprendiz dura 2 horas, e depois do login ele precisa cair na correção certa. */
const linkDaCorrecao = (envioId: string) => `${APP_URL()}/entrar?corrigir=${envioId}`;

export async function enviarEmail(e: Email): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY;
  try {
    if (!chave && process.env.VERCEL) {
      // Site de demonstração sem Resend: o disco da Vercel é só leitura, então vai para o log da função.
      console.info("[email] (não enviado, sem RESEND_API_KEY)", e.para, e.assunto);
      return true;
    }
    if (!chave) {
      const dir = process.env.PASTA_DADOS || path.join(process.cwd(), ".data");
      await fs.mkdir(dir, { recursive: true });
      await fs.appendFile(path.join(dir, "emails.log"), JSON.stringify({ em: new Date().toISOString(), para: e.para, assunto: e.assunto, texto: e.texto }) + "\n");
      return true;
    }
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_REMETENTE || "Atestados Pão dos Pobres <atestados@exemplo.org>",
        to: [e.para], subject: e.assunto, text: e.texto, html: e.html,
      }),
    });
    if (!r.ok) console.error("[email] falhou", r.status, await r.text().catch(() => ""));
    return r.ok;
  } catch (err) {
    console.error("[email] erro", (err as Error).message);
    return false;
  }
}

function modelo(titulo: string, paragrafos: string[], botao: { texto: string; url: string }) {
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f8fc;font-family:Arial,sans-serif;color:#1b2a3d">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
  <p style="margin:0 0 24px;font-weight:bold;color:#003262">Fundação Pão dos Pobres · Jovem Aprendiz</p>
  <div style="background:#fff;border-radius:16px;padding:28px">
    <h1 style="margin:0 0 16px;font-size:22px;color:#003262">${esc(titulo)}</h1>
    ${paragrafos.map((p) => `<p style="margin:0 0 14px;line-height:1.5">${p}</p>`).join("")}
    <a href="${botao.url}" style="display:inline-block;margin-top:8px;background:#005993;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">${esc(botao.texto)}</a>
  </div>
  <p style="margin:20px 0 0;font-size:12px;color:#5b6b80">Você recebeu este e-mail porque participa do programa Jovem Aprendiz. Não responda: esta caixa não é lida.</p>
</div></body></html>`;
  const texto = [titulo, "", ...paragrafos.map((p) => p.replace(/<[^>]+>/g, "")), "", `${botao.texto}: ${botao.url}`].join("\n");
  return { html, texto };
}

async function destinatario(aprendizId: string) {
  const [a] = await query<{ email: string | null; nome: string }>(
    "select email, coalesce(nome_social, nome_completo) as nome from aprendizes where id = $1", [aprendizId]);
  return a?.email ? { email: a.email, primeiroNome: a.nome.split(" ")[0] } : null;
}

export async function avisarEnvioRecebido(aprendizId: string, protocolo: string, reenvio: boolean) {
  const d = await destinatario(aprendizId);
  if (!d) return;
  const { html, texto } = modelo(
    reenvio ? "Recebemos a correção do seu documento" : "Recebemos seu documento",
    [`Oi, ${esc(d.primeiroNome)}!`, `O protocolo é <strong>${esc(protocolo)}</strong>. A secretaria vai conferir e você acompanha a situação pelo site.`],
    { texto: "Ver meus envios", url: `${APP_URL()}/aprendiz` },
  );
  await enviarEmail({ para: d.email, assunto: `Documento recebido · ${protocolo}`, html, texto });
}

export async function avisarDecisao(envioId: string, decisao: "correcao" | "recusado", motivo: string) {
  const [e] = await query<{ aprendiz_id: string; protocolo: string }>("select aprendiz_id, protocolo from envios where id = $1", [envioId]);
  if (!e) return;
  const d = await destinatario(e.aprendiz_id);
  if (!d) return;
  const correcao = decisao === "correcao";
  const { html, texto } = modelo(
    correcao ? "A secretaria pediu uma correção" : "Seu documento foi recusado",
    [
      `Oi, ${esc(d.primeiroNome)}! Sobre o protocolo <strong>${esc(e.protocolo)}</strong>:`,
      `<em>“${esc(motivo)}”</em>`,
      correcao ? "Mande o documento de novo pelo site." : "Se tiver dúvida, fale com a secretaria do programa.",
    ],
    { texto: correcao ? "Corrigir agora" : "Ver meus envios", url: correcao ? linkDaCorrecao(envioId) : `${APP_URL()}/aprendiz` },
  );
  await enviarEmail({ para: d.email, assunto: `${correcao ? "Correção pedida" : "Documento recusado"} · ${e.protocolo}`, html, texto });
}

/** Só avisa que há resposta: o texto do pedido e o da secretaria ficam no site. */
export async function avisarPedidoRespondido(aprendizId: string) {
  const d = await destinatario(aprendizId);
  if (!d) return;
  const { html, texto } = modelo("A secretaria respondeu seu pedido", [`Oi, ${esc(d.primeiroNome)}!`, "Entre no site para ver a resposta."], { texto: "Ver meus pedidos", url: `${APP_URL()}/aprendiz/pedidos` });
  await enviarEmail({ para: d.email, assunto: "A secretaria respondeu seu pedido", html, texto });
}

export async function avisarAssinatura(aprendizId: string) {
  const d = await destinatario(aprendizId);
  if (!d) return;
  const { html, texto } = modelo("Sua declaração foi assinada", [`Oi, ${esc(d.primeiroNome)}!`, "A coordenação assinou. Entre no site e baixe a folha de novo, agora com a assinatura."], { texto: "Ver minhas declarações", url: `${APP_URL()}/aprendiz/declaracao` });
  await enviarEmail({ para: d.email, assunto: "Sua declaração foi assinada", html, texto });
}

/** Lembrete de correção que ainda não chegou. O motivo não vai de novo: ele aparece no site, depois do login. */
export async function avisarLembrete(envioId: string): Promise<boolean> {
  const [e] = await query<{ aprendiz_id: string; protocolo: string }>("select aprendiz_id, protocolo from envios where id = $1 and status = 'correcao'", [envioId]);
  const d = e && (await destinatario(e.aprendiz_id));
  if (!d) return false;
  const { html, texto } = modelo(
    "Falta a correção do seu documento",
    [
      `Oi, ${esc(d.primeiroNome)}! A secretaria pediu uma correção no protocolo <strong>${esc(e.protocolo)}</strong> e o documento novo ainda não chegou.`,
      "Entre no site para ver o que precisa mudar e mandar de novo. Enquanto isso, o documento não está aceito.",
      "Se tiver dúvida, fale com a secretaria do programa.",
    ],
    { texto: "Corrigir agora", url: linkDaCorrecao(envioId) },
  );
  return enviarEmail({ para: d.email, assunto: `Lembrete: falta a correção · ${e.protocolo}`, html, texto });
}
