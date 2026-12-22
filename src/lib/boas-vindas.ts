/** Mensagem para a secretaria mandar a quem acabou de ser cadastrado. Nunca leva CPF, nascimento nem turma: ela sai do sistema. */
export function mensagemDeBoasVindas(nome: string, site: string): string {
  return [
    `Oi, ${nome.trim().split(/\s+/)[0]}! 👋`,
    "",
    "Aqui é da secretaria do Jovem Aprendiz, da Fundação Pão dos Pobres. Seu cadastro no nosso site está pronto:",
    `${site}/entrar`,
    "",
    "*Para entrar:* use seu CPF e sua data de nascimento. Não precisa de senha.",
    "",
    "*No site você pode:*",
    "• mandar seu atestado, por foto ou PDF",
    "• baixar suas declarações",
    "• fazer pedidos à secretaria",
    "",
    "⏰ Faltou? Mande o atestado em até 48 horas.",
    "",
    "Se não conseguir entrar, responda aqui.",
  ].join("\n");
}

/** Número no formato do WhatsApp (55 + DDD + celular). Nulo se não parece um celular do Brasil. */
export function celularParaWhatsApp(telefone: string | null | undefined): string | null {
  const n = (telefone ?? "").replace(/\D/g, "").replace(/^0+/, "").replace(/^55(?=\d{11}$)/, "");
  return /^[1-9]{2}9\d{8}$/.test(n) ? `55${n}` : null;
}
