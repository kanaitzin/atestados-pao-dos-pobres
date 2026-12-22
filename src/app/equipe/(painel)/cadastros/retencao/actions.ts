"use server";
import { plural } from "@/lib/regras";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/sessao";
import { expurgar, mesesDeRetencao } from "@/lib/retencao";

export async function expurgarAgora(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const eu = await exigirAdmin();
  const meses = mesesDeRetencao();
  if (!meses) return { erro: "A retenção não está configurada (RETENCAO_MESES)." };
  if (f.get("entendo") !== "on") return { erro: "Marque a confirmação: não dá para desfazer." };
  const r = await expurgar(meses, eu.id);
  revalidatePath("/equipe", "layout");
  redirect(`/equipe/cadastros/retencao?ok=${encodeURIComponent(`${plural(r.envios, "envio expurgado", "envios expurgados")}, ${plural(r.arquivos, "arquivo apagado", "arquivos apagados")}.`)}`);
}
