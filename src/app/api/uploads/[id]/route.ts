import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { aprendizAtual } from "@/lib/sessao";
import { armazenamento } from "@/lib/storage";
import { TAMANHO_MAX_ARQUIVO } from "@/lib/regras";

/** Só no driver local: faz o papel da URL assinada do Supabase Storage. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (armazenamento.nome !== "local") return new Response(null, { status: 404 });
  const { id } = await params;
  const a = await aprendizAtual();
  if (!a || !/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  const [u] = await query<{ storage_path: string }>(
    "select storage_path from uploads where id = $1 and aprendiz_id = $2 and not recebido and usado_em is null and criado_em > now() - interval '1 hour'",
    [id, a.id],
  );
  if (!u) return NextResponse.json({ erro: "Link de envio inválido ou expirado." }, { status: 404 });
  if (Number(req.headers.get("content-length") ?? 0) > TAMANHO_MAX_ARQUIVO) return NextResponse.json({ erro: "Arquivo grande demais." }, { status: 413 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > TAMANHO_MAX_ARQUIVO) return NextResponse.json({ erro: "Arquivo grande demais." }, { status: 413 });
  await armazenamento.salvar(u.storage_path, bytes, req.headers.get("content-type") ?? "application/octet-stream");
  await query("update uploads set recebido = true where id = $1", [id]);
  return new Response(null, { status: 200 });
}
