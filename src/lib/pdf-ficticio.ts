// Gera um PDF simples de uma página, usado só nos dados fictícios.
export function pdfFicticio(linhas: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const corpo = [
    "0.85 0.89 0.95 rg 40 700 515 100 re f",
    "0.0 0.2 0.38 rg BT /F1 22 Tf 60 760 Td (" + esc(linhas[0]) + ") Tj ET",
    "BT /F1 11 Tf 60 735 Td (DOCUMENTO FICTICIO - GERADO PARA TESTES) Tj ET",
    ...linhas.slice(1).map((l, i) => `0 0 0 rg BT /F1 13 Tf 60 ${660 - i * 26} Td (${esc(l)}) Tj ET`),
    "0.6 0.6 0.6 RG 60 260 m 300 260 l S",
    "BT /F1 10 Tf 60 245 Td (Assinatura e carimbo) Tj ET",
  ].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(corpo, "latin1")} >>\nstream\n${corpo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  let out = "%PDF-1.4\n";
  const offs: number[] = [];
  objs.forEach((o, i) => {
    offs.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  out += offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, "latin1"));
}
