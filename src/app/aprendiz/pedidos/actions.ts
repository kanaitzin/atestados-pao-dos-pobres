"use server";
import { revalidatePath } from "next/cache";
import { validarPedido } from "@/lib/pedidos";
import { cancelarPedido, criarPedido } from "@/lib/pedidos-servidor";
import { exigirAprendiz } from "@/lib/sessao";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** vez: muda a cada pedido aceito, para o formulário voltar vazio. */
export type EstadoPedido = { erro?: string; vez?: number };

export async function pedir(_: EstadoPedido, f: FormData): Promise<EstadoPedido> {
  const a = await exigirAprendiz();
  const r = validarPedido(f.get("tipo"), f.get("detalhe"));
  if ("erro" in r) return r;
  const erro = await criarPedido(a.id, r.tipo, r.detalhe);
  if (erro) return { erro };
  revalidatePath("/aprendiz", "layout");
  return { vez: Date.now() };
}

export async function cancelar(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const a = await exigirAprendiz();
  const id = String(f.get("id") ?? "");
  const ok = UUID.test(id) && (await cancelarPedido(a.id, id));
  revalidatePath("/aprendiz", "layout");
  return ok ? {} : { erro: "Não dá mais para cancelar: a secretaria já começou a ver. Atualize a página." };
}
