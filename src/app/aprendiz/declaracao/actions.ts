"use server";
import { revalidatePath } from "next/cache";
import { pedirAssinatura } from "@/lib/declaracao-servidor";
import { exigirAprendiz } from "@/lib/sessao";

export async function pedirAssinaturaDaMinha(f: FormData) {
  const a = await exigirAprendiz();
  await pedirAssinatura(String(f.get("id") ?? ""), a.id);
  revalidatePath("/aprendiz/declaracao");
}
