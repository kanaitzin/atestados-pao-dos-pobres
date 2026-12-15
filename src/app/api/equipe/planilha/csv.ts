/** CSV no padrão do Excel brasileiro: ponto e vírgula e aspas. */
export function linhaCsv(campos: string[]): string {
  return campos.map((c) => (/[;"\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : /^[=+\-@]/.test(c) ? `'${c}` : c)).join(";");
}
