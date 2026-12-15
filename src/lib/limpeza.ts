import "server-only";
import { query } from "./db";
import { armazenamento } from "./storage";

/** Apaga arquivos que subiram mas nunca viraram envio (aprendiz desistiu no meio). */
export async function limparUploadsOrfaos(horas = 24) {
  const orfaos = await query<{ id: string; storage_path: string }>(
    `select id, storage_path from uploads where usado_em is null and criado_em < now() - ($1 || ' hours')::interval limit 500`,
    [String(horas)],
  );
  if (!orfaos.length) return 0;
  await armazenamento.apagar(orfaos.map((o) => o.storage_path)).catch(() => undefined);
  await query("delete from uploads where id = any($1::uuid[])", [orfaos.map((o) => o.id)]);
  return orfaos.length;
}
