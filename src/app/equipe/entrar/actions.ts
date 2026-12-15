"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { bloqueadoPorTentativas, entrarComoEquipe, ipDoPedido, limparTentativas, LIMITE_REDE, registrarFalha } from "@/lib/sessao";
import { googleConfigurado } from "@/lib/google";

// Hash qualquer, só para o tempo de resposta ser igual quando o e-mail não existe.
let hashFalso: string | undefined;
const HASH_FALSO = () => (hashFalso ??= bcrypt.hashSync("nao-e-uma-senha", 10));

export async function entrarEquipe(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const ip = await ipDoPedido();
  if (await bloqueadoPorTentativas(`equipe:${email}`) || await bloqueadoPorTentativas(`ip:${ip}`, LIMITE_REDE)) {
    return { erro: "Muitas tentativas erradas. Espere 15 minutos." };
  }
  const [u] = await query<{ id: string; senha_hash: string | null }>("select id, senha_hash from usuarios_equipe where email = $1 and ativo", [email]);
  // Mesma resposta para e-mail inexistente, senha errada ou conta só-Google: não revela quem é da equipe.
  const confere = await bcrypt.compare(senha, u?.senha_hash ?? HASH_FALSO());
  if (!u?.senha_hash || !confere) {
    await registrarFalha(`equipe:${email}`, `ip:${ip}`);
    return { erro: googleConfigurado() ? "E-mail ou senha incorretos. Se a sua conta entra pelo Google, use o botão “Entrar com Google”." : "E-mail ou senha incorretos." };
  }
  await limparTentativas(`equipe:${email}`);
  await query("update usuarios_equipe set ultimo_acesso = now() where id = $1", [u.id]);
  await entrarComoEquipe(u.id);
  redirect("/equipe/triagem");
}
