"use server";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { cpfValido, soDigitos } from "@/lib/regras";
import { bloqueadoPorTentativas, limparTentativas, entrarComoAprendiz } from "@/lib/sessao";

export type EstadoEntrar = { erro?: string; cpf?: string; nascimento?: string };

export async function entrar(_: EstadoEntrar, form: FormData): Promise<EstadoEntrar> {
  const cpf = soDigitos(String(form.get("cpf") ?? ""));
  const nascimento = String(form.get("nascimento") ?? "");
  const volta = { cpf: String(form.get("cpf") ?? ""), nascimento };

  if (!cpfValido(cpf)) return { ...volta, erro: "Esse CPF não é válido. Confira os números." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return { ...volta, erro: "Informe sua data de nascimento." };
  if (await bloqueadoPorTentativas(`aprendiz:${cpf}`)) return { ...volta, erro: "Muitas tentativas. Espere 15 minutos e tente de novo." };

  const [a] = await query<{ id: string }>(
    "select id from aprendizes where cpf = $1 and data_nascimento = $2 and ativo",
    [cpf, nascimento],
  );
  if (!a) {
    return { ...volta, erro: "Não encontramos um aprendiz com esse CPF e essa data de nascimento. Se os dados estão certos, fale com a secretaria." };
  }
  await limparTentativas(`aprendiz:${cpf}`);
  await entrarComoAprendiz(a.id);
  redirect(String(form.get("destino") ?? "") === "lista" ? "/aprendiz" : "/aprendiz/enviar");
}
