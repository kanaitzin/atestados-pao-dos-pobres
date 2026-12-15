/**
 * CSV no padrão do Excel brasileiro: ponto e vírgula e aspas.
 * Campo que começa com = + - @ (ou tab/enter) vira texto com um apóstrofo na frente,
 * para o Excel não executar como fórmula (CSV injection). Isso vem ANTES das aspas.
 */
export function campoCsv(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

export function linhaCsv(campos: string[]): string {
  return campos.map(campoCsv).join(";");
}
