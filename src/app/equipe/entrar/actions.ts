"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { bloqueadoPorTentativas, entrarComoEquipe } from "@/lib/sessao";

export async function entrarEquipe(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (bloqueadoPorTentativas(`equipe:${email}`)) return { erro: "Muitas tentativas. Espere 15 minutos." };
  const [u] = await query<{ id: string; senha_hash: string }>("select id, senha_hash from usuarios_equipe where email = $1 and ativo", [email]);
  if (!u || !(await bcrypt.compare(senha, u.senha_hash))) return { erro: "E-mail ou senha incorretos." };
  await entrarComoEquipe(u.id);
  redirect("/equipe/triagem");
}
