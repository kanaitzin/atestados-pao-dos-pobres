"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Prazo, Status } from "@/components/Status";
import { PreviaEnvio } from "./PreviaEnvio";

type Linha = {
  id: string; protocolo: string; nome: string; turma: string | null; turno: string | null; empresa: string | null;
  tipo: string; descricao_outros: string | null; data_inicio: string; data_fim: string; criado_em: string; no_prazo: boolean;
  status: string; retirado_em: string | null; retirado_por: string | null; n_arquivos: number;
  arquivos: { id: string; mime: string }[];
};

/** Formatos para mandar à empresa: sempre com os próprios documentos. */
const FORMATOS = [
  { formato: "pdf_completo", rotulo: "PDF completo" },
  { formato: "docx_completo", rotulo: "Word completo" },
  { formato: "xlsx_completo", rotulo: "Excel completo" },
  { formato: "zip", rotulo: "ZIP por turma" },
] as const;
type Formato = (typeof FORMATOS)[number]["formato"];

/** Baixa o que o servidor gerou: o próprio arquivo ou, se for grande, um link temporário. */
export async function baixarResposta(r: Response, reserva: string) {
  if ((r.headers.get("Content-Type") ?? "").includes("application/json")) {
    const { url, erro } = (await r.json()) as { url?: string; erro?: string };
    if (!url) throw new Error(erro ?? "Não foi possível gerar o arquivo.");
    Object.assign(document.createElement("a"), { href: url }).click();
    return;
  }
  const blob = await r.blob();
  // Nome com acentos vem em filename* (veja nome-arquivo.ts)
  const codificado = r.headers.get("Content-Disposition")?.match(/filename\*=UTF-8''([^;]+)/)?.[1];
  const arquivo = codificado ? decodeURIComponent(codificado) : reserva;
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: arquivo }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const dataBR = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
const quando = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

export function TabelaEnvios({ visao, linhas, ordem, de, ate }: { visao: string; linhas: Linha[]; ordem?: string; de?: string; ate?: string }) {
  const router = useRouter();
  const selecionavel = visao === "retirada" || visao === "arquivo";
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const todos = linhas.length > 0 && marcados.size === linhas.length;

  const alternar = (id: string) => setMarcados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const [mover, setMover] = useState(true);
  const alternarGrupo = (ids: string[]) => {
    const tudo = ids.every((id) => marcados.has(id));
    setMarcados((s) => { const n = new Set(s); ids.forEach((id) => (tudo ? n.delete(id) : n.add(id))); return n; });
  };

  async function baixar(formato: Formato) {
    const moverAgora = visao === "retirada" && mover;
    const rotulo = FORMATOS.find((f) => f.formato === formato)!.rotulo;
    setOcupado(`Preparando ${rotulo} com ${marcados.size} documento(s)${moverAgora ? " e movendo para o Arquivo" : ""}…`);
    setAviso(null);
    try {
      const r = await fetch("/api/equipe/zip", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [...marcados], mover: moverAgora, formato, ordem, de, ate }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro ?? `Não foi possível gerar ${rotulo}.`);
      await baixarResposta(r, `Atestados.${formato === "zip" ? "zip" : "pdf"}`);
      setAviso(moverAgora ? `${marcados.size} documento(s) baixado(s) e movido(s) para o Arquivo.` : `${marcados.size} documento(s) baixado(s).`);
      setMarcados(new Set());
      router.refresh();
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  async function devolver() {
    setOcupado("Devolvendo…");
    const r = await fetch("/api/equipe/zip", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [...marcados] }) });
    setOcupado(null);
    setAviso(r.ok ? `${marcados.size} documento(s) voltaram para “Para retirar”.` : "Não foi possível devolver.");
    setMarcados(new Set());
    router.refresh();
  }

  // Blocos: por empresa quando a ordem pede; por turma no padrão de "Para retirar"
  const grupos = useMemo(() => {
    const chave = ordem === "empresa_nome" || ordem === "empresa_data" ? (l: Linha) => l.empresa ?? "Sem empresa"
      : visao === "retirada" && !ordem ? (l: Linha) => l.turma ?? "Sem turma" : null;
    if (!chave) return [{ linhas, titulo: null as string | null }];
    const m = new Map<string, Linha[]>();
    for (const l of linhas) m.set(chave(l), [...(m.get(chave(l)) ?? []), l]);
    return [...m].map(([titulo, ls]) => ({ linhas: ls, titulo }));
  }, [linhas, visao, ordem]);

  if (!linhas.length) {
    const vazio: Record<string, string> = {
      triagem: "Nada para conferir agora. Novos envios aparecem aqui assim que os aprendizes mandarem.",
      retirada: "Nenhum documento aceito esperando retirada com esses filtros.",
      arquivo: "Nenhum documento retirado com esses filtros.",
      aprendiz: "Nenhum documento esperando o aprendiz.",
    };
    return <p className="mt-6 rounded-2xl border border-dashed border-linha bg-white px-6 py-10 text-center text-suave">{vazio[visao]}</p>;
  }

  return (
    <section className="mt-6">
      <div className="mb-3 flex flex-wrap items-center gap-3" aria-live="polite">
        <p className="text-sm text-suave"><strong className="text-marinho">{linhas.length}</strong> documento(s)</p>
        {selecionavel && marcados.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-marinho px-3 py-2 text-white">
            <span className="px-1 text-sm font-bold">{marcados.size} selecionado(s)</span>
            <span className="px-1 text-sm">Baixar com os documentos:</span>
            {FORMATOS.map((f) => (
              <button key={f.formato} onClick={() => baixar(f.formato)} disabled={!!ocupado} className="botao min-h-9 bg-white px-3 text-sm text-marinho hover:bg-azul-claro">
                {f.rotulo}
              </button>
            ))}
            {visao === "retirada" && (
              <label className="flex items-center gap-2 px-1 text-sm">
                <input type="checkbox" checked={mover} onChange={(e) => setMover(e.target.checked)} className="size-4 accent-white" />
                Mover para o Arquivo ao baixar
              </label>
            )}
            {visao === "arquivo" && (
              <button onClick={devolver} disabled={!!ocupado} className="botao min-h-9 border border-white/40 px-3 text-sm hover:bg-white/10">Devolver para “Para retirar”</button>
            )}
          </div>
        )}
        {ocupado && <p className="text-sm font-bold text-azul">{ocupado}</p>}
        {aviso && !ocupado && <p className="text-sm font-bold text-ok">{aviso}</p>}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-linha bg-white">
        <table className="w-full min-w-[940px] text-left text-sm">
          <thead className="border-b border-linha bg-fundo text-marinho">
            <tr>
              {selecionavel && (
                <th className="w-10 px-3 py-3">
                  <input type="checkbox" aria-label="Selecionar todos" checked={todos} onChange={() => setMarcados(todos ? new Set() : new Set(linhas.map((l) => l.id)))} className="size-4 accent-azul" />
                </th>
              )}
              <th className="w-16 px-3 py-3">Ver</th>
              <th className="px-3 py-3">Aprendiz</th>
              {visao !== "retirada" && <th className="px-3 py-3">Turma</th>}
              <th className="px-3 py-3">Empresa</th>
              <th className="px-3 py-3">Documento</th>
              <th className="px-3 py-3">Período</th>
              <th className="px-3 py-3 text-right">Dias</th>
              <th className="px-3 py-3">Enviado</th>
              <th className="px-3 py-3">{visao === "arquivo" ? "Retirado" : "Situação"}</th>
            </tr>
          </thead>
          {grupos.map((g) => (
            <tbody key={g.titulo ?? "todos"} className="divide-y divide-linha/70">
              {g.titulo && (
                <tr className="bg-azul-claro/50">
                  <th colSpan={(selecionavel ? 1 : 0) + (visao !== "retirada" ? 1 : 0) + 8} className="px-3 py-2 text-left">
                    <label className="flex items-center gap-3 font-bold text-marinho">
                      {selecionavel && <input type="checkbox" aria-label={`Selecionar todos de ${g.titulo}`} className="size-4 accent-azul" checked={g.linhas.every((l) => marcados.has(l.id))} onChange={() => alternarGrupo(g.linhas.map((l) => l.id))} />}
                      {g.titulo} <span className="font-normal text-suave">· {g.linhas.length}</span>
                    </label>
                  </th>
                </tr>
              )}
              {g.linhas.map((l) => (
                <tr key={l.id} className={`hover:bg-azul-claro/30 ${marcados.has(l.id) ? "bg-azul-claro/40" : ""}`}>
                  {selecionavel && (
                    <td className="px-3 py-2.5">
                      <input type="checkbox" aria-label={`Selecionar ${l.nome}`} checked={marcados.has(l.id)} onChange={() => alternar(l.id)} className="size-4 accent-azul" />
                    </td>
                  )}
                  <td className="px-3 py-2">
                    <PreviaEnvio
                      triagem={visao === "triagem"}
                      d={{
                        id: l.id, nome: l.nome, protocolo: l.protocolo, noPrazo: l.no_prazo, arquivos: l.arquivos,
                        turma: l.turma, empresa: l.empresa,
                        documento: l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo,
                        periodo: l.data_inicio === l.data_fim ? dataBR(l.data_inicio) : `${dataBR(l.data_inicio)} a ${dataBR(l.data_fim)}`,
                      }}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <Link href={`/equipe/envio/${l.id}`} className="font-bold text-marinho underline-offset-2 hover:underline">{l.nome}</Link>
                    <span className="block text-xs text-suave">{l.protocolo}{l.n_arquivos > 1 ? ` · ${l.n_arquivos} arquivos` : ""}</span>
                  </td>
                  {visao !== "retirada" && <td className="px-3 py-2.5">{l.turma ?? <span className="text-suave">Sem turma</span>}</td>}
                  <td className="px-3 py-2.5">{l.empresa ?? <span className="text-suave">Sem empresa</span>}</td>
                  <td className="px-3 py-2.5">{l.descricao_outros ? <>Outros: {l.descricao_outros}</> : l.tipo}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{l.data_inicio === l.data_fim ? dataBR(l.data_inicio) : `${dataBR(l.data_inicio)} a ${dataBR(l.data_fim)}`}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{dias(l.data_inicio, l.data_fim)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">{quando(l.criado_em)}</td>
                  <td className="px-3 py-2.5">
                    {visao === "arquivo" && l.retirado_em ? (
                      <span className="whitespace-nowrap text-suave">{quando(l.retirado_em)}<span className="block text-xs">{l.retirado_por}</span></span>
                    ) : visao === "aprendiz" ? (
                      <Status status={l.status} />
                    ) : (
                      <Prazo noPrazo={l.no_prazo} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
