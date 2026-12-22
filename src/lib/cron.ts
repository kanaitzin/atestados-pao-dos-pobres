/** O Vercel Cron (vercel.json) envia "Authorization: Bearer $CRON_SECRET". Sem o segredo configurado, ninguém passa. */
export function cronAutorizado(req: Request) {
  const segredo = process.env.CRON_SECRET;
  return !!segredo && req.headers.get("authorization") === `Bearer ${segredo}`;
}
