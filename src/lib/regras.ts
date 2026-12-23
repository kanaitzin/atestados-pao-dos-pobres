// Regras de negócio puras (sem banco, sem rede): fáceis de testar.

/** Prazo de entrega: até 48h depois da data do atestado, contado em dias corridos. */
export const PRAZO_DIAS = 2;

export const LIMITE_MB = 5;
export const TAMANHO_MAX_ARQUIVO = LIMITE_MB * 1024 * 1024; // 5 MB por arquivo
export const MAX_ARQUIVOS = 5;
export const MIMES_ACEITOS = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;

export function soDigitos(v: string): string {
  return v.replace(/\D/g, "");
}

export function cpfValido(entrada: string): boolean {
  const cpf = soDigitos(entrada);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const dv = (base: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return dv(cpf.slice(0, 9), 10) === Number(cpf[9]) && dv(cpf.slice(0, 10), 11) === Number(cpf[10]);
}

export function formatarCpf(cpf: string): string {
  const d = soDigitos(cpf).padStart(11, "0");
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

// Datas no formato ISO "AAAA-MM-DD", tratadas sempre em UTC para não sofrer com fuso.
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function somarDias(dataIso: string, dias: number): string {
  const d = parse(dataIso);
  d.setUTCDate(d.getUTCDate() + dias);
  return iso(d);
}

/** Volta N meses; se o dia não existe no mês de destino, usa o último dia (31/03 − 1 mês = 28 ou 29/02). */
/** Recusa só o impossível: data no futuro ou mais de 120 anos (ano digitado pela metade, como 0009). Qualquer idade pode ser cadastrada. */
export const nascimentoPossivel = (d: string, hoje = hojeEmPortoAlegre()) => d <= hoje && d >= subtrairMeses(hoje, 120 * 12);
export const ERRO_NASCIMENTO = "Confira o ano de nascimento: essa data não é possível.";

/** Fora de 14 a 24 anos o sistema pergunta se a data está certa, sem impedir: há turma que aceita qualquer idade. Nulo = não precisa perguntar. */
export function idadeParaConferir(nascimento: string, hoje = hojeEmPortoAlegre()): string | null {
  const [a, m, d] = nascimento.split("-").map(Number);
  const [ha, hm, hd] = hoje.split("-").map(Number);
  const anos = ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
  if (anos >= 14 && anos <= 24) return null;
  return anos < 1 ? "menos de 1 ano" : plural(anos, "ano", "anos");
}

export function subtrairMeses(dataIso: string, meses: number): string {
  const [a, m, d] = dataIso.split("-").map(Number);
  const total = a * 12 + (m - 1) - meses;
  const ano = Math.floor(total / 12);
  const mes = total - ano * 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(ano, mes, Math.min(d, ultimo))));
}

export function diasEntre(inicioIso: string, fimIso: string): number {
  return Math.round((parse(fimIso).getTime() - parse(inicioIso).getTime()) / 86_400_000) + 1;
}

/** O mesmo "hoje" dentro de um comando SQL: o banco roda em UTC, então current_date vira o dia seguinte às 21h. */
export const HOJE_SQL = "(now() at time zone 'America/Sao_Paulo')::date";

/** "AAAA-MM-DD" que existe no calendário (31 de fevereiro não passa: o banco recusaria com erro). */
export function dataValida(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = parse(v);
  return !Number.isNaN(d.getTime()) && iso(d) === v;
}

/** 1 documento, 2 documentos. */
export const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

/** Data de hoje no fuso de Porto Alegre. */
export function hojeEmPortoAlegre(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

export function calcularPrazo(dataInicioIso: string, enviadoEm: Date = new Date()) {
  const prazoLimite = somarDias(dataInicioIso, PRAZO_DIAS);
  const dataEnvio = hojeEmPortoAlegre(enviadoEm);
  return { prazoLimite, noPrazo: dataEnvio <= prazoLimite };
}

/** Divide um período em dias por mês (atestado de 30/10 a 01/11 → out: 2, nov: 1). */
export function diasPorMes(inicioIso: string, fimIso: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (let d = parse(inicioIso); d <= parse(fimIso); d.setUTCDate(d.getUTCDate() + 1)) {
    const chave = iso(d).slice(0, 7);
    out[chave] = (out[chave] ?? 0) + 1;
  }
  return out;
}

export function validarPeriodo(inicioIso: string, fimIso: string, hojeIso: string): string | null {
  if (!dataValida(inicioIso) || !dataValida(fimIso)) return "Informe as datas de início e fim.";
  if (fimIso < inicioIso) return "A data final não pode ser antes da data de início.";
  if (inicioIso > somarDias(hojeIso, 30)) return "A data de início está muito no futuro. Confira o ano.";
  if (inicioIso < somarDias(hojeIso, -365)) return "A data de início é de mais de um ano atrás. Confira o ano.";
  if (diasEntre(inicioIso, fimIso) > 180) return "O período passa de 180 dias. Confira as datas.";
  return null;
}

/** Confere a assinatura real do arquivo (não confia na extensão nem no tipo enviado pelo navegador). */
export function detectarMime(bytes: Uint8Array): string | null {
  const h = (n: number) => bytes[n];
  if (h(0) === 0x25 && h(1) === 0x50 && h(2) === 0x44 && h(3) === 0x46) return "application/pdf";
  if (h(0) === 0xff && h(1) === 0xd8 && h(2) === 0xff) return "image/jpeg";
  if (h(0) === 0x89 && h(1) === 0x50 && h(2) === 0x4e && h(3) === 0x47) return "image/png";
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 8) === "ftyp" && /^(heic|heix|hevc|mif1|msf1|heif)$/.test(ascii(8, 12))) return "image/heic";
  return null;
}

/** "Maria Eduarda da Silva" → "MARIA_EDUARDA_DA_SILVA" (para nomes de arquivo). */
export function slugArquivo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
}

export function formatarData(isoData: string): string {
  const [a, m, d] = isoData.split("-");
  return `${d}/${m}/${a}`;
}

export const TURNOS: Record<string, string> = { manha: "Manhã", tarde: "Tarde" };

/**
 * Nomes das listas da secretaria, na ordem das etapas. Ficam num lugar só: menu, títulos, avisos e documentos usam estes.
 * As chaves são as do endereço (/equipe/retirada) e continuam as mesmas, para os links salvos não quebrarem.
 */
export const ETAPAS = { triagem: "Triagem", retirada: "Aceitos", arquivo: "Enviados à empresa", aprendiz: "Com o aprendiz" } as const;
/** Situação de um documento que já saiu de Aceitos. */
export const ENVIADO_A_EMPRESA = "Enviado à empresa";

export const STATUS: Record<string, { rotulo: string; tom: "neutro" | "ok" | "aviso" | "erro" }> = {
  enviado: { rotulo: "Aguardando análise", tom: "neutro" },
  correcao: { rotulo: "Correção pedida", tom: "aviso" },
  recusado: { rotulo: "Recusado", tom: "erro" },
  aceito: { rotulo: "Aceito", tom: "ok" },
};

/** Enquanto a pessoa digita: 12345678909 vira 123.456.789-09. */
export function mascaraCpf(v: string) {
  const d = soDigitos(v).slice(0, 11);
  return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

/** 51999998888 vira (51) 99999-8888. Se tiver letras (ramal, recado), fica como foi escrito. */
export function mascaraTelefone(v: string) {
  if (/[^\d\s()+.-]/.test(v)) return v;
  let d = soDigitos(v);
  if (d.length > 11) d = d.replace(/^55/, "");
  if (d.length < 3 || d.length > 11) return v;
  const meio = d.length === 11 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}${d.length > meio ? `-${d.slice(meio)}` : ""}`;
}

/** Só números: 10052008 vira 10/05/2008. Aceita também "1/5/2008" e a data que o navegador preenche sozinho (2008-05-10). */
export function mascaraData(v: string) {
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const d = v
    .replace(/^(\d)[/.-]/, (_, a) => `0${a}/`)
    .replace(/^(\d{2})[/.-]?(\d)[/.-]/, (_, a, b) => `${a}/0${b}/`)
    .replace(/\D/g, "").slice(0, 8);
  return d.replace(/^(\d{2})(\d)/, "$1/$2").replace(/^(\d{2}\/\d{2})(\d)/, "$1/$2");
}
