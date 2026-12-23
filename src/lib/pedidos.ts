// Pedidos do aprendiz à secretaria: regras e textos puros, fáceis de testar.
export type TipoPedido = "comparecimento" | "frequencia" | "certificado" | "empresa" | "cadastro" | "outro";
export type Situacao = "aberto" | "andamento" | "pronto" | "recusado" | "cancelado";

/** pergunta: o que ajuda a secretaria a atender. Quando "precisa", o pedido não vai sem ela. */
export const TIPOS_PEDIDO: Record<TipoPedido, { rotulo: string; pergunta: string; precisa: boolean }> = {
  comparecimento: { rotulo: "Declaração de comparecimento", pergunta: "Em que dia e horário você esteve lá, e para quê?", precisa: true },
  frequencia: { rotulo: "Declaração de frequência", pergunta: "De que período? Para quem é?", precisa: false },
  certificado: { rotulo: "Certificado ou declaração de conclusão", pergunta: "Para quem é? Tem data para entregar?", precisa: false },
  empresa: { rotulo: "Declaração com a empresa e o contrato", pergunta: "Para quem é? O que precisa aparecer?", precisa: false },
  cadastro: { rotulo: "Corrigir meus dados", pergunta: "O que está errado, e qual é o certo?", precisa: true },
  outro: { rotulo: "Outro pedido", pergunta: "Explique o que é e para quando.", precisa: true },
};
export const ehTipo = (t: unknown): t is TipoPedido => typeof t === "string" && Object.hasOwn(TIPOS_PEDIDO, t);

export const SITUACOES: Record<Situacao, { rotulo: string; tom: "neutro" | "ok" | "aviso" | "erro" }> = {
  aberto: { rotulo: "Enviado", tom: "neutro" },
  andamento: { rotulo: "Em andamento", tom: "aviso" },
  pronto: { rotulo: "Pronto", tom: "ok" },
  recusado: { rotulo: "Não foi possível", tom: "erro" },
  cancelado: { rotulo: "Cancelado", tom: "neutro" },
};

export const MAX_TEXTO = 500;
/** Tamanho do documento que a secretaria manda na resposta. A Vercel recusa pedidos de mais de 4,5 MB. */
export const ANEXO_MB = 4;
/** Pedidos esperando resposta ao mesmo tempo, por pessoa. */
export const MAX_ABERTOS = 5;

// Sem caracteres de controle (o Postgres recusa o nulo); a quebra de linha fica.
const limpar = (v: unknown) => (typeof v === "string" ? v : "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim();

export function validarPedido(tipo: unknown, detalhe: unknown): { tipo: TipoPedido; detalhe: string | null } | { erro: string } {
  if (!ehTipo(tipo)) return { erro: "Escolha o que você precisa." };
  const texto = limpar(detalhe);
  if (TIPOS_PEDIDO[tipo].precisa && texto.length < 3) return { erro: `Escreva para a secretaria: ${TIPOS_PEDIDO[tipo].pergunta}` };
  if (texto.length > MAX_TEXTO) return { erro: `Escreva menos: o limite é de ${MAX_TEXTO} letras.` };
  return { tipo, detalhe: texto || null };
}

/** A equipe responde com uma destas três. "Pronto" e "não foi possível" precisam dizer algo ao aprendiz. */
export function validarResposta(situacao: unknown, resposta: unknown, temAnexo = false): { situacao: "andamento" | "pronto" | "recusado"; resposta: string | null } | { erro: string } {
  if (situacao !== "andamento" && situacao !== "pronto" && situacao !== "recusado") return { erro: "Ação inválida." };
  const texto = limpar(resposta) || (temAnexo && situacao === "pronto" ? "Seu documento está pronto. É só baixar." : "");
  if (situacao === "pronto" && texto.length < 3) return { erro: "Anexe o documento ou escreva como receber. Por exemplo: “Pode buscar na secretaria, das 8h às 17h.”" };
  if (situacao === "recusado" && texto.length < 3) return { erro: "Escreva o motivo. O aprendiz vai ver essa mensagem." };
  if (texto.length > MAX_TEXTO) return { erro: `Escreva menos: o limite é de ${MAX_TEXTO} letras.` };
  return { situacao, resposta: texto || null };
}
