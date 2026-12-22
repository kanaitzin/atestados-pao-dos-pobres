"use server";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { lerData } from "@/lib/planilha";
import { cpfValido, soDigitos } from "@/lib/regras";
import { bloqueadoPorTentativas, entrarComoAprendiz, ipDoPedido, limparTentativas, LIMITE_REDE, registrarFalha } from "@/lib/sessao";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export type EstadoEntrar = { erro?: string; cpf?: string; nascimento?: string };

export async function entrar(_: EstadoEntrar, form: FormData): Promise<EstadoEntrar> {
  const cpf = soDigitos(String(form.get("cpf") ?? ""));
  const digitado = String(form.get("nascimento") ?? "").trim();
  const nascimento = /^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}$|^\d{4}-\d{2}-\d{2}$/.test(digitado) ? lerData(digitado) : null;
  const volta = { cpf: String(form.get("cpf") ?? ""), nascimento: digitado };

  if (!cpfValido(cpf)) return { ...volta, erro: "Esse CPF não é válido. Confira os números." };
  if (!nascimento) return { ...volta, erro: digitado ? "Confira a data de nascimento: dia, mês e ano com 4 números, como 10/05/2008." : "Informe sua data de nascimento." };
  const ip = await ipDoPedido();
  if (await bloqueadoPorTentativas(`aprendiz:${cpf}`) || await bloqueadoPorTentativas(`ip:${ip}`, LIMITE_REDE)) {
    return { ...volta, erro: "Muitas tentativas erradas. Espere um pouco e tente de novo, ou fale com a secretaria." };
  }

  const [a] = await query<{ id: string }>(
    "select id from aprendizes where cpf = $1 and data_nascimento = $2 and ativo",
    [cpf, nascimento],
  );
  if (!a) {
    await registrarFalha(`aprendiz:${cpf}`, `ip:${ip}`);
    return { ...volta, erro: "Não encontramos um aprendiz com esse CPF e essa data de nascimento. Se os dados estão certos, fale com a secretaria." };
  }
  await limparTentativas(`aprendiz:${cpf}`);
  await entrarComoAprendiz(a.id);
  // Veio do e-mail de correção: vai direto para ela (a página confere se é deste aprendiz)
  const corrigir = String(form.get("corrigir") ?? "");
  if (UUID.test(corrigir)) redirect(`/aprendiz/enviar?corrigir=${corrigir}`);
  redirect(String(form.get("destino") ?? "") === "lista" ? "/aprendiz" : "/aprendiz/enviar");
}
