import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { query } from "@/lib/db";
import { aprendizAtual } from "@/lib/sessao";
import { armazenamento } from "@/lib/storage";
import { LIMITE_MB, MIMES_ACEITOS, TAMANHO_MAX_ARQUIVO } from "@/lib/regras";

const Pedido = z.object({
  nome: z.string().min(1).max(200),
  mime: z.string().max(100),
  tamanho: z.number().int().positive(),
});

/** Passo 1 do envio: o aprendiz pede uma URL de uso único para subir UM arquivo. */
export async function POST(req: Request) {
  const a = await aprendizAtual();
  if (!a) return NextResponse.json({ erro: "Sua sessão expirou. Entre de novo." }, { status: 401 });
  const p = Pedido.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ erro: "Pedido inválido." }, { status: 400 });
  const { nome, mime, tamanho } = p.data;
  if (tamanho > TAMANHO_MAX_ARQUIVO) return NextResponse.json({ erro: `O arquivo “${nome}” passa de ${LIMITE_MB} MB.` }, { status: 413 });
  // HEIC às vezes chega sem tipo no navegador; o tipo real é conferido pelos bytes depois.
  if (mime && !(MIMES_ACEITOS as readonly string[]).includes(mime)) {
    return NextResponse.json({ erro: `O arquivo “${nome}” não é PDF nem foto.` }, { status: 415 });
  }
  const [{ n }] = await query<{ n: number }>(
    "select count(*)::int as n from uploads where aprendiz_id = $1 and criado_em > now() - interval '1 hour'", [a.id]);
  if (n >= 30) return NextResponse.json({ erro: "Muitos arquivos em pouco tempo. Espere um pouco e tente de novo." }, { status: 429 });

  const storagePath = randomUUID();
  const [u] = await query<{ id: string }>(
    "insert into uploads (aprendiz_id, storage_path, nome_original, tamanho_declarado) values ($1, $2, $3, $4) returning id",
    [a.id, storagePath, nome.slice(0, 120), tamanho],
  );
  const destino = await armazenamento.urlDeEnvio(storagePath, u.id, mime);
  return NextResponse.json({ id: u.id, ...destino });
}
