/** Baixa o que o servidor gerou: o próprio arquivo ou, se for grande, um link temporário. Em caso de erro, lança a mensagem. */
export async function baixarResposta(r: Response, reserva: string) {
  if ((r.headers.get("Content-Type") ?? "").includes("application/json")) {
    const { url, erro } = (await r.json().catch(() => ({}))) as { url?: string; erro?: string };
    if (!r.ok || !url) throw new Error(erro ?? "Não foi possível gerar o arquivo. Tente de novo em alguns segundos.");
    Object.assign(document.createElement("a"), { href: url }).click();
    return;
  }
  if (!r.ok) throw new Error("Não foi possível gerar o arquivo. Tente de novo em alguns segundos.");
  const blob = await r.blob();
  // Nome com acentos vem em filename* (veja nome-arquivo.ts)
  const codificado = r.headers.get("Content-Disposition")?.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const arquivo = codificado ? decodeURIComponent(codificado) : reserva;
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: arquivo }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Erro de rede do navegador ("Failed to fetch") em português. */
export const mensagemDeErro = (e: unknown) =>
  e instanceof TypeError ? "Sem conexão. Confira a internet e tente de novo." : (e as Error).message;
