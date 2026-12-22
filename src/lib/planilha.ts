// Leitura de planilhas (CSV ou XLSX) e interpretação das linhas de aprendizes.
// Puro: sem banco. A importação em si fica em cadastros.ts.
import JSZip from "jszip";
import { ERRO_NASCIMENTO, cpfValido, hojeEmPortoAlegre, nascimentoPossivel, soDigitos } from "./regras";

export type Celula = string;

/** Remove acentos, caixa e espaços extras: "Adm GHC  Manhã" → "adm ghc manha". */
export function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[·.\-_/]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}

// ---------------- CSV ----------------
export function lerCsv(texto: string): Celula[][] {
  const t = texto.replace(/^﻿/, "");
  const primeira = t.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: Celula[][] = [];
  let linha: Celula[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter((l) => l.some((c) => c.trim()));
}

// ---------------- XLSX (primeira aba) ----------------
export const xmlTexto = (s: string) =>
  s
    .replace(/<rPh\b[\s\S]*?<\/rPh>/g, "") // guia fonético (planilhas em japonês), não é texto
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&")
    .replace(/_x([0-9A-F]{4})_/g, (_, h) => String.fromCharCode(parseInt(h, 16)));

function colunaIndice(ref: string): number {
  const letras = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export async function lerXlsx(bytes: Uint8Array): Promise<Celula[][]> {
  const zip = await JSZip.loadAsync(bytes);
  // Proteção contra "zip bomba": limita o tamanho descompactado lido.
  const ler = async (nome: string) => {
    const f = zip.file(nome);
    if (!f) return null;
    const s = await f.async("string");
    if (s.length > 20_000_000) throw new Error("Planilha grande demais.");
    return s;
  };
  const workbook = await ler("xl/workbook.xml");
  const rels = await ler("xl/_rels/workbook.xml.rels");
  if (!workbook || !rels) throw new Error("Arquivo XLSX inválido.");
  const rid = workbook.match(/<sheet\b[^>]*r:id="([^"]+)"/)?.[1];
  const alvo = rid && new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1]
    || rid && new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${rid}"`).exec(rels)?.[1];
  const caminho = alvo ? (alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`) : "xl/worksheets/sheet1.xml";
  const folha = await ler(caminho);
  if (!folha) throw new Error("Não encontrei a primeira aba da planilha.");

  const compartilhadas: string[] = [];
  const ss = await ler("xl/sharedStrings.xml");
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) compartilhadas.push(xmlTexto(m[1]));

  const linhas: Celula[][] = [];
  for (const row of folha.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const linha: Celula[] = [];
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const ref = attrs.match(/r="([A-Z]+\d+)"/)?.[1];
      const tipo = attrs.match(/t="([^"]+)"/)?.[1];
      const corpo = c[2] ?? "";
      let valor = "";
      if (tipo === "s") valor = compartilhadas[Number(corpo.match(/<v>([^<]*)<\/v>/)?.[1])] ?? "";
      else if (tipo === "inlineStr") valor = xmlTexto(corpo.match(/<is>([\s\S]*?)<\/is>/)?.[1] ?? "");
      else valor = xmlTexto(corpo.match(/<v>([^<]*)<\/v>/)?.[1] ?? "");
      const idx = ref ? colunaIndice(ref) : linha.length;
      linha[idx] = valor;
    }
    linhas.push(Array.from(linha, (v) => v ?? ""));
  }
  return linhas.filter((l) => l.some((c) => c?.trim()));
}

export async function lerPlanilha(bytes: Uint8Array, nome: string): Promise<Celula[][]> {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (zip || /\.xlsx$/i.test(nome)) return lerXlsx(bytes);
  if (/\.xls$/i.test(nome)) throw new Error("Formato .xls antigo. Salve como .xlsx ou .csv.");
  return lerCsv(new TextDecoder("utf-8").decode(bytes));
}

// ---------------- Datas ----------------
/** Aceita 10/05/2008, 10-05-2008, 2008-05-10, 10/05/08 e número de série do Excel. */
export function lerData(v: string): string | null {
  const s = v.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let a: number, mes: number, d: number;
  if (m) [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) {
    [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (a < 100) a += 2000 + a > Number(hojeEmPortoAlegre().slice(0, 4)) ? 1900 : 2000; // "60" é 1960
  } else if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const base = Date.UTC(1899, 11, 30);
    const dt = new Date(base + Math.floor(Number(s)) * 86_400_000);
    [a, mes, d] = [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
  } else return null;
  const dt = new Date(Date.UTC(a, mes - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

// ---------------- Linhas de aprendizes ----------------
const CABECALHOS: Record<string, string[]> = {
  nome: ["nome", "nome completo", "aprendiz", "nome do aprendiz", "aluno", "nome do aluno"],
  nome_social: ["nome social"],
  cpf: ["cpf"],
  nascimento: ["nascimento", "data de nascimento", "data nascimento", "dt nascimento", "data nasc"],
  email: ["email", "e mail", "e-mail"],
  telefone: ["telefone", "celular", "whatsapp", "fone"],
  turma: ["turma"],
  empresa: ["empresa", "empresa contratante"],
};

export type LinhaAprendiz = {
  linha: number;
  nome: string; nome_social: string; cpf: string; nascimento: string | null;
  email: string; telefone: string; turma: string; empresa: string;
  erros: string[];
};

export function interpretarAprendizes(tabela: Celula[][]): { linhas: LinhaAprendiz[]; erroGeral?: string } {
  if (tabela.length < 2) return { linhas: [], erroGeral: "A planilha está vazia ou só tem o cabeçalho." };
  const cab = tabela[0].map((c) => normalizar(c ?? ""));
  const col: Record<string, number> = {};
  for (const [campo, nomes] of Object.entries(CABECALHOS)) {
    const i = cab.findIndex((c) => nomes.map(normalizar).includes(c));
    if (i >= 0) col[campo] = i;
  }
  const faltando = ["nome", "cpf", "nascimento", "turma"].filter((c) => col[c] === undefined);
  if (faltando.length) return { linhas: [], erroGeral: `Faltam as colunas: ${faltando.join(", ")}. Use o modelo.` };

  const cpfsVistos = new Map<string, number>();
  const linhas = tabela.slice(1).map((l, i): LinhaAprendiz => {
    const v = (campo: string) => (col[campo] === undefined ? "" : String(l[col[campo]] ?? "").trim());
    const cpfBruto = v("cpf");
    const cpf = soDigitos(cpfBruto).padStart(cpfBruto ? 11 : 0, "0"); // Excel come zeros à esquerda
    const r: LinhaAprendiz = {
      linha: i + 2,
      nome: v("nome").replace(/\s+/g, " "),
      nome_social: v("nome_social"),
      cpf,
      nascimento: lerData(v("nascimento")),
      email: v("email").toLowerCase(),
      telefone: v("telefone"),
      turma: v("turma"),
      empresa: v("empresa"),
      erros: [],
    };
    if (r.nome.split(" ").length < 2) r.erros.push("Nome completo incompleto");
    if (!cpfValido(cpf)) r.erros.push("CPF inválido");
    if (!r.nascimento) r.erros.push("Data de nascimento inválida");
    else if (!nascimentoPossivel(r.nascimento)) r.erros.push(ERRO_NASCIMENTO);
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) r.erros.push("E-mail inválido");
    if (!r.turma) r.erros.push("Turma vazia");
    const antes = cpfsVistos.get(cpf);
    if (cpf && antes) r.erros.push(`CPF repetido (linha ${antes})`);
    else if (cpf) cpfsVistos.set(cpf, r.linha);
    return r;
  });
  return { linhas };
}
