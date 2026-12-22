"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Prazo, Status } from "@/components/Status";
import { ENVIADO_A_EMPRESA, ETAPAS, diasEntre, plural } from "@/lib/regras";
import { baixarResposta, mensagemDeErro, prazoDoDownload } from "../baixar";
import { JanelaPrevia, Olhinho } from "./PreviaEnvio";

type Linha = {
  id: string; protocolo: string; nome: string; turma: string | null; turno: string | null; empresa: string | null;
  tipo: string; descricao_outros: string | null; data_inicio: string; data_fim: string; criado_em: string; no_prazo: boolean;
  status: string; retirado_em: string | null; retirado_por: string | null; n_arquivos: number;
  observacao: string | null; sobreposto: string | null; lembrete_em: string | null; sem_email: boolean;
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

const FEITO: Record<string, string> = { aceito: "aceito", correcao: "com correção pedida", recusado: "recusado" };
const documentos = (n: number) => plural(n, "documento", "documentos");
const quando = (iso: string) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
const CAIXA = "size-5 accent-azul";
const SO_COMPUTADOR = "hidden px-2 py-2.5 md:table-cell min-[1360px]:px-3";
/** Colunas curtas (datas, dias, situação) ficam no centro; nomes e textos, à esquerda, para ler de cima a baixo. */
const CENTRO = `${SO_COMPUTADOR} text-center`;

export function TabelaEnvios({ visao, linhas, total, ano, consulta, ordem, de, ate }: {
  visao: string; linhas: Linha[]; total: number; ano: string; consulta: string; ordem?: string; de?: string; ate?: string;
}) {
  const router = useRouter();
  const selecionavel = visao === "retirada" || visao === "arquivo";
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ erro: boolean; texto: string } | null>(null);
  const [mover, setMover] = useState(true);
  // Guarda a linha aberta, e não só o id: a lista nova pode chegar já sem ela, junto com a resposta da decisão,
  // e a janela não pode sumir antes de avisar e passar para o próximo.
  const [aberta, setAberta] = useState<{ linha: Linha; lugar: number } | null>(null);
  const [seguir, setSeguir] = useState(true);
  const [recado, setRecado] = useState<string | null>(null);
  // O que acabou de ser decidido some na hora; quando a lista nova chega do servidor, ela é que vale.
  const [decididos, setDecididos] = useState<{ base: Linha[]; ids: Set<string> }>({ base: linhas, ids: new Set() });
  const visiveis = useMemo(() => (decididos.base === linhas && decididos.ids.size ? linhas.filter((l) => !decididos.ids.has(l.id)) : linhas), [linhas, decididos]);

  // Blocos: por empresa quando a ordem pede; por turma no padrão de Aceitos
  const grupos = useMemo(() => {
    const chave = ordem === "empresa_nome" || ordem === "empresa_data" ? (l: Linha) => l.empresa ?? "Sem empresa"
      : visao === "retirada" && !ordem ? (l: Linha) => l.turma ?? "Sem turma" : null;
    if (!chave) return [{ linhas: visiveis, titulo: null as string | null }];
    const m = new Map<string, Linha[]>();
    for (const l of visiveis) m.set(chave(l), [...(m.get(chave(l)) ?? []), l]);
    return [...m].map(([titulo, ls]) => ({ linhas: ls, titulo }));
  }, [visiveis, visao, ordem]);

  const naTela = useMemo(() => grupos.flatMap((g) => g.linhas), [grupos]);
  const selecionados = useMemo(() => naTela.filter((l) => marcados.has(l.id)).map((l) => l.id), [naTela, marcados]);
  const todos = naTela.length > 0 && selecionados.length === naTela.length;
  const totalAgora = total - (linhas.length - visiveis.length);
  const achada = aberta ? naTela.findIndex((l) => l.id === aberta.linha.id) : -1;
  const atual = aberta && (achada >= 0 ? naTela[achada] : aberta.linha);
  /** Vizinho do documento aberto. Se ele já saiu da lista, o seguinte ocupou o lugar dele. */
  const vizinho = (passo: 1 | -1) => (!aberta ? undefined : achada >= 0 ? naTela[achada + passo] : naTela[passo === 1 ? aberta.lugar : aberta.lugar - 1]);

  const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}${iso.slice(0, 4) === ano ? "" : `/${iso.slice(2, 4)}`}`;
  const periodo = (l: Linha) => (l.data_inicio === l.data_fim ? dataBR(l.data_inicio) : `${dataBR(l.data_inicio)} a ${dataBR(l.data_fim)}`);
  const documento = (l: Linha) => (l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo);
  const endereco = (l: Linha) => `/equipe/envio/${l.id}${consulta ? `?volta=${encodeURIComponent(consulta)}` : ""}`;

  const alternar = (ids: string[]) => {
    const tudo = ids.every((id) => marcados.has(id));
    setMarcados((s) => { const n = new Set(s); ids.forEach((id) => (tudo ? n.delete(id) : n.add(id))); return n; });
  };

  const mostrar = (linha: Linha) => setAberta({ linha, lugar: naTela.indexOf(linha) });
  function abrir(linha: Linha) {
    setRecado(null);
    mostrar(linha);
  }

  function aoDecidir(decisao: string) {
    if (!atual) return;
    const proximo = vizinho(1) ?? vizinho(-1);
    const texto = `Documento de ${atual.nome} ${FEITO[decisao] ?? "decidido"}.`;
    setDecididos((d) => ({ base: linhas, ids: new Set(d.base === linhas ? [...d.ids, atual.id] : [atual.id]) }));
    if (seguir && proximo) {
      // O lugar já conta sem o documento que acabou de sair
      setAberta({ linha: proximo, lugar: naTela.filter((l) => l.id !== atual.id).indexOf(proximo) });
      setRecado(texto);
    } else {
      setAberta(null);
      setAviso({ erro: false, texto });
    }
    router.refresh();
  }

  async function baixar(formato: Formato) {
    const moverAgora = visao === "retirada" && mover;
    const rotulo = FORMATOS.find((f) => f.formato === formato)!.rotulo;
    const n = selecionados.length;
    setOcupado(`Preparando ${rotulo} com ${documentos(n)}${moverAgora ? ` e passando para ${ETAPAS.arquivo}` : ""}…`);
    setAviso(null);
    try {
      const r = await fetch("/api/equipe/zip", { method: "POST", signal: prazoDoDownload(), headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: selecionados, mover: moverAgora, formato, ordem, de, ate }) });
      await baixarResposta(r, `Atestados.${formato === "pdf_completo" ? "pdf" : "zip"}`);
      const baixou = `${documentos(n)} ${n === 1 ? "baixado" : "baixados"}`;
      setAviso({ erro: false, texto: moverAgora ? `${baixou} e ${n === 1 ? "passado" : "passados"} para ${ETAPAS.arquivo}.` : `${baixou}.` });
      setMarcados(new Set());
      router.refresh();
    } catch (e) {
      setAviso({ erro: true, texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  async function devolver() {
    const n = selecionados.length;
    setOcupado(`Voltando para ${ETAPAS.retirada}…`);
    setAviso(null);
    try {
      const r = await fetch("/api/equipe/zip", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: selecionados }) });
      if (!r.ok) throw new Error("Não foi possível voltar agora. Tente de novo em alguns segundos.");
      setAviso({ erro: false, texto: `${documentos(n)} ${n === 1 ? "voltou" : "voltaram"} para ${ETAPAS.retirada}.` });
      setMarcados(new Set());
      router.refresh();
    } catch (e) {
      setAviso({ erro: true, texto: mensagemDeErro(e) });
    } finally {
      setOcupado(null);
    }
  }

  const mensagens = (
    <div aria-live="polite" className="empty:hidden">
      {ocupado && <p className="mb-3 rounded-xl bg-azul-claro px-4 py-3 text-sm font-bold text-marinho">{ocupado}</p>}
      {aviso && !ocupado && (
        <p role={aviso.erro ? "alert" : undefined} className={`mb-3 rounded-xl px-4 py-3 text-sm font-bold ${aviso.erro ? "bg-erro-fundo text-erro" : "bg-ok-fundo text-ok"}`}>{aviso.texto}</p>
      )}
    </div>
  );

  const previa = atual && (
    <JanelaPrevia
      d={{ ...atual, noPrazo: atual.no_prazo, documento: documento(atual), periodo: `${periodo(atual)} (${plural(diasEntre(atual.data_inicio, atual.data_fim), "dia", "dias")})` }}
      lugar={achada >= 0 ? `${achada + 1} de ${naTela.length}` : null} temAnterior={!!vizinho(-1)} temProximo={!!vizinho(1)}
      triagem={visao === "triagem"} seguir={seguir} setSeguir={setSeguir}
      recado={recado && <p role="status" className="rounded-xl bg-ok-fundo px-3 py-2 text-sm font-bold text-ok">{recado}</p>}
      ir={(passo) => { const l = vizinho(passo); if (l) abrir(l); }}
      aoDecidir={aoDecidir} fechar={() => setAberta(null)} endereco={endereco(atual)}
    />
  );

  if (!visiveis.length) {
    const vazio: Record<string, string> = {
      triagem: consulta ? "Nada para conferir com esses filtros." : "Nada para conferir agora. Novos envios aparecem aqui assim que os aprendizes mandarem.",
      retirada: consulta ? "Nenhum documento aceito com esses filtros." : "Nenhum documento esperando para ir à empresa. Os aceitos na Triagem aparecem aqui.",
      arquivo: consulta ? "Nenhum documento enviado à empresa com esses filtros." : "Nenhum documento enviado à empresa ainda.",
      aprendiz: consulta ? "Nenhum documento com o aprendiz com esses filtros." : "Nenhum documento esperando o aprendiz.",
    };
    return (
      <section className="mt-5">
        {previa}
        {mensagens}
        <div className="rounded-2xl border border-dashed border-linha bg-superficie px-6 py-10 text-center text-suave">
          <svg aria-hidden viewBox="0 0 24 24" className="mx-auto mb-3 size-10 text-azul/60" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 13h4l2 3h4l2-3h4M4 13l3-8h10l3 8v6H4z" /></svg>
          <p>{vazio[visao]}</p>
          {consulta && <Link href={`/equipe/${visao}`} className="botao-secundario mt-4 min-h-10 text-sm">Limpar filtros</Link>}
        </div>
      </section>
    );
  }

  const colunas = (selecionavel ? 1 : 0) + (visao !== "retirada" ? 1 : 0) + 8;

  return (
    <section className="mt-5">
      {previa}
      {mensagens}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-sm text-suave">
          {totalAgora > naTela.length
            ? <>Mostrando os primeiros <strong className="text-marinho">{naTela.length}</strong> de <strong className="text-marinho">{totalAgora.toLocaleString("pt-BR")}</strong> documentos. Use os filtros para ver os outros.</>
            : <><strong className="text-marinho">{naTela.length}</strong> {naTela.length === 1 ? "documento" : "documentos"}</>}
        </p>
        {selecionavel && selecionados.length === 0 && <p className="text-sm text-suave">Marque os documentos para baixar ou mover.</p>}
      </div>

      {selecionados.length > 0 && (
        <div role="region" aria-label="Documentos selecionados" className="sticky top-[4.5rem] z-10 mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl md:top-2 bg-noite px-3 py-2 text-white shadow-folha">
          <span className="px-1 text-sm font-bold" aria-live="polite">{plural(selecionados.length, "selecionado", "selecionados")}</span>
          {/* No celular, os botões ficam numa linha que rola para o lado: a barra não cobre a lista */}
          <div className="order-2 -mx-3 flex w-[calc(100%+1.5rem)] gap-2 overflow-x-auto px-3 py-1 lg:order-none lg:m-0 lg:w-auto lg:overflow-visible lg:p-0">
            {FORMATOS.map((f) => (
              <button key={f.formato} type="button" onClick={() => baixar(f.formato)} disabled={!!ocupado} className="botao min-h-10 bg-superficie px-3 text-sm text-marinho hover:bg-azul-claro shrink-0">
                {f.rotulo}
              </button>
            ))}
          </div>
          {visao === "retirada" && (
            <label className="order-1 flex min-h-10 w-full items-center gap-2 px-1 text-sm sm:w-auto lg:order-none">
              <input type="checkbox" checked={mover} onChange={(e) => setMover(e.target.checked)} className="size-5 accent-white" />
              Ao baixar, passar para Enviados
            </label>
          )}
          {visao === "arquivo" && (
            <button type="button" onClick={devolver} disabled={!!ocupado} className="botao min-h-10 border border-white/40 px-3 text-sm hover:bg-white/10">Voltar para {ETAPAS.retirada}</button>
          )}
          <button type="button" onClick={() => setMarcados(new Set())} disabled={!!ocupado} className="botao min-h-10 px-3 text-sm underline underline-offset-2 hover:bg-white/10 ml-auto">Limpar seleção</button>
        </div>
      )}

      <div className="overflow-x-auto cartao">
        <table className="w-full text-left text-sm md:min-w-[940px]">
          <thead className="border-b border-linha bg-azul-claro text-marinho">
            <tr>
              {selecionavel && (
                <th className="w-11 py-1 pl-2 pr-0">
                  <label className="grid size-10 place-items-center">
                    <input type="checkbox" aria-label="Selecionar todos" checked={todos} onChange={() => alternar(naTela.map((l) => l.id))} className={CAIXA} />
                  </label>
                </th>
              )}
              <th className="w-20 px-3 py-3 text-center">Ver</th>
              <th className="px-3 py-3">Aprendiz</th>
              {visao !== "retirada" && <th className={SO_COMPUTADOR}>Turma</th>}
              <th className={SO_COMPUTADOR}>Empresa</th>
              <th className={SO_COMPUTADOR}>Documento</th>
              <th className={CENTRO}>Período</th>
              <th className={CENTRO}>Dias</th>
              <th className={CENTRO}>Recebido</th>
              <th className={CENTRO}>{visao === "arquivo" ? ENVIADO_A_EMPRESA : "Situação"}</th>
            </tr>
          </thead>
          {grupos.map((g) => (
            <tbody key={g.titulo ?? "todos"} className="divide-y divide-linha/70 border-b border-linha/70 last:border-b-0">
              {g.titulo && (
                <tr className="bg-azul-claro/50">
                  <th colSpan={colunas} scope="colgroup" className="py-1 pl-2 pr-3 text-left">
                    <label className="flex min-h-10 items-center gap-1 font-bold text-marinho">
                      {selecionavel && <span className="grid size-10 shrink-0 place-items-center"><input type="checkbox" aria-label={`Selecionar todos de ${g.titulo}`} className={CAIXA} checked={g.linhas.every((l) => marcados.has(l.id))} onChange={() => alternar(g.linhas.map((l) => l.id))} /></span>}
                      <span className={selecionavel ? "" : "pl-1"}>{g.titulo} <span className="font-normal text-suave">· {g.linhas.length}</span></span>
                    </label>
                  </th>
                </tr>
              )}
              {g.linhas.map((l) => {
                const situacao = visao === "arquivo" && l.retirado_em ? (
                  <span className="text-suave"><span className="whitespace-nowrap">{quando(l.retirado_em)}</span><span className="block text-xs">{l.retirado_por}</span></span>
                ) : visao === "aprendiz" ? (
                  <>
                    <Status status={l.status} />
                    {l.status === "correcao" && (l.sem_email
                      ? <span className="mt-1 block text-xs text-aviso">Sem e-mail: avise por outro meio</span>
                      : l.lembrete_em && <span className="mt-1 block text-xs text-suave">Lembrete enviado em {quando(l.lembrete_em)}</span>)}
                  </>
                ) : <Prazo noPrazo={l.no_prazo} />;
                const n = diasEntre(l.data_inicio, l.data_fim);
                return (
                  <tr key={l.id} className={`align-top md:align-middle ${marcados.has(l.id) ? "bg-azul-claro/40" : "hover:bg-azul-claro/30"}`}>
                    {selecionavel && (
                      <td className="py-2 pl-2 pr-0">
                        <label className="grid size-10 place-items-center">
                          <input type="checkbox" aria-label={`Selecionar ${l.nome}`} checked={marcados.has(l.id)} onChange={() => alternar([l.id])} className={CAIXA} />
                        </label>
                      </td>
                    )}
                    <td className="px-3 py-2"><Olhinho nome={l.nome} arquivos={l.arquivos} abrir={() => abrir(l)} /></td>
                    <td className="py-2.5 pl-1 pr-3 md:px-3">
                      <Link href={endereco(l)} className="text-base font-bold text-marinho underline-offset-2 hover:underline md:text-sm">{l.nome}</Link>
                      <span className="block text-xs text-suave"><span className="whitespace-nowrap">{l.protocolo}</span>{l.n_arquivos > 1 ? ` · ${l.n_arquivos} arquivos` : ""}</span>
                      {/* No celular, a linha vira um cartão: tudo embaixo do nome, sem rolar para o lado */}
                      <div className="mt-1.5 space-y-0.5 md:hidden">
                        <p className="font-bold text-tinta">{documento(l)}</p>
                        <p className="tabular-nums">{periodo(l)} <span className="text-suave">· {plural(n, "dia", "dias")}</span></p>
                        <p className="text-suave">{l.turma ?? "Sem turma"} · {l.empresa ?? "Sem empresa"}</p>
                        <div className="pt-0.5">{situacao}</div>
                      </div>
                      {l.sobreposto && visao === "triagem" && <span className="mt-1 inline-block rounded-md bg-aviso-fundo px-1.5 text-xs font-bold text-aviso">Pode ser repetido</span>}
                    </td>
                    {visao !== "retirada" && <td className={SO_COMPUTADOR}>{l.turma ?? <span className="text-suave">Sem turma</span>}</td>}
                    <td className={SO_COMPUTADOR}>{l.empresa ?? <span className="text-suave">Sem empresa</span>}</td>
                    <td className={SO_COMPUTADOR}>{documento(l)}</td>
                    <td className={`${CENTRO} whitespace-nowrap tabular-nums`}>{periodo(l)}</td>
                    <td className={`${CENTRO} tabular-nums`}>{n}</td>
                    <td className={`${CENTRO} whitespace-nowrap tabular-nums`}>{quando(l.criado_em)}</td>
                    <td className={CENTRO}>{situacao}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}
