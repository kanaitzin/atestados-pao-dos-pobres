import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";
import { acessosDoEnvio, detalheEnvio, outrosEnvios } from "@/lib/consultas";
import { ENVIADO_A_EMPRESA, ETAPAS, diasEntre, diasPorMes, formatarCpf, formatarData, TURNOS } from "@/lib/regras";
import { Prazo, Status } from "@/components/Status";
import { Decisao } from "./Decisao";
import { Reabrir } from "./Reabrir";
import { Visualizador } from "./Visualizador";

export const metadata: Metadata = { title: "Envio" };

const EVENTO: Record<string, string> = {
  enviado: "Enviado pelo aprendiz", reenviado: "Reenviado pelo aprendiz", aceito: "Aceito", correcao: "Correção pedida",
  recusado: "Recusado", retirado: ENVIADO_A_EMPRESA, devolvido: `Voltou para ${ETAPAS.retirada}`, reaberto: "Voltou para a Triagem",
};

const ACESSO: Record<string, string> = {
  visualizar: "Abriu o documento", baixar: "Baixou o documento", baixar_zip: "Baixou no ZIP por turma",
  baixar_pdf_completo: "Baixou no PDF completo", baixar_docx_completo: "Baixou no Word completo", baixar_xlsx_completo: "Baixou no Excel completo",
};

export default async function DetalheEnvio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ volta?: string | string[] }> }) {
  await exigirEquipe();
  const { id } = await params;
  const d = await detalheEnvio(id);
  if (!d) notFound();
  const { envio: e, arquivos, eventos } = d;
  const [outros, acessos] = await Promise.all([outrosEnvios(e.aprendiz_id, id), acessosDoEnvio(id)]);
  const cobre = (o: { data_inicio: string; data_fim: string }) => o.data_inicio <= e.data_fim && o.data_fim >= e.data_inicio;
  const fmt = (dt: Date) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(dt);
  const porMes = Object.entries(diasPorMes(e.data_inicio, e.data_fim));
  const voltar = e.retirado_em ? "arquivo" : e.status === "aceito" ? "retirada" : e.status === "enviado" ? "triagem" : "aprendiz";
  // Volta para a lista com os mesmos filtros de antes
  const { volta } = await searchParams;
  const filtros = typeof volta === "string" && volta ? `?${new URLSearchParams(volta)}` : "";
  const ultimaVersao = arquivos.length ? Math.max(...arquivos.map((a) => a.versao)) : 0;

  return (
    <main>
      <Link href={`/equipe/${voltar}${filtros}`} className="inline-flex min-h-9 items-center text-sm font-bold text-azul underline underline-offset-2">Voltar para a lista</Link>
      <div className="mt-2 grid gap-6 xl:grid-cols-[1fr_380px]">
        {arquivos.length ? (
          <Visualizador arquivos={arquivos.filter((a) => a.versao === ultimaVersao).concat(arquivos.filter((a) => a.versao !== ultimaVersao))} />
        ) : (
          <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-linha bg-white p-8 text-center">
            <div>
              <p className="text-lg font-bold text-marinho">Arquivo apagado pela política de retenção</p>
              <p className="mt-1 text-sm text-suave">
                {e.expurgado_em ? `Expurgado em ${fmt(e.expurgado_em)}. ` : ""}O registro do envio continua valendo como comprovação.
              </p>
            </div>
          </div>
        )}

        <aside aria-label="Dados do envio" className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Status status={e.status} retirado={!!e.retirado_em} />
              <Prazo noPrazo={e.no_prazo} />
            </div>
            <h1 className="mt-3 text-2xl font-extrabold">{e.nome}</h1>
            <p className="text-suave">CPF {formatarCpf(e.cpf)} · {e.protocolo}</p>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-linha bg-white p-4 text-sm">
            <div className="col-span-2"><dt className="text-suave">Documento</dt><dd className="text-base font-bold text-marinho">{e.tipo}{e.descricao_outros ? `: ${e.descricao_outros}` : ""}</dd></div>
            <div><dt className="text-suave">Período</dt><dd className="font-bold text-marinho">{formatarData(e.data_inicio)}{e.data_fim !== e.data_inicio && <> a {formatarData(e.data_fim)}</>}</dd></div>
            <div><dt className="text-suave">Dias</dt><dd className="font-bold text-marinho">{diasEntre(e.data_inicio, e.data_fim)}{porMes.length > 1 && <span className="font-normal text-suave"> ({porMes.map(([m, n]) => `${n} em ${m.slice(5)}/${m.slice(2, 4)}`).join(", ")})</span>}</dd></div>
            <div><dt className="text-suave">Turma</dt><dd className="font-bold text-marinho">{e.turma ?? "Sem turma"}</dd></div>
            <div><dt className="text-suave">Turno</dt><dd className="font-bold text-marinho">{TURNOS[e.turno ?? ""] ?? "Não informado"}</dd></div>
            <div><dt className="text-suave">Empresa</dt><dd className="font-bold text-marinho">{e.empresa ?? "Sem empresa"}</dd></div>
            <div><dt className="text-suave">Prazo até</dt><dd className="font-bold text-marinho">{formatarData(e.prazo_limite)}</dd></div>
            <div className="col-span-2"><dt className="text-suave">Recebido em</dt><dd className="font-bold text-marinho">{fmt(e.criado_em)}</dd></div>
            {e.observacao && <div className="col-span-2 rounded-xl bg-azul-claro/60 p-3"><dt className="text-suave">Recado do aprendiz</dt><dd className="text-tinta">“{e.observacao}”</dd></div>}
            {e.motivo_status && <div className="col-span-2 rounded-xl bg-aviso-fundo p-3"><dt className="text-aviso">Mensagem enviada ao aprendiz</dt><dd className="text-tinta">“{e.motivo_status}”</dd></div>}
          </dl>

          {e.status === "enviado" && <Decisao id={e.id} />}
          {e.status === "aceito" && !e.retirado_em && (
            <p className="rounded-xl bg-ok-fundo p-4 text-sm text-ok">Está em <Link href="/equipe/retirada" className="font-bold underline">{ETAPAS.retirada}</Link>, pronto para mandar à empresa.</p>
          )}

          {e.status !== "enviado" && !e.retirado_em && !e.expurgado_em && <Reabrir id={e.id} avisado={e.status !== "aceito"} />}

          {outros.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Outros envios deste aprendiz</h2>
              <ul className="mt-2 divide-y divide-linha/70 rounded-2xl border border-linha bg-white text-sm">
                {outros.map((o) => (
                  <li key={o.id}>
                    <Link href={`/equipe/envio/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-2.5 hover:bg-azul-claro/40">
                      <span>
                        <span className="block font-bold text-marinho">{o.tipo}</span>
                        <span className="text-suave">{formatarData(o.data_inicio)}{o.data_fim !== o.data_inicio && <> a {formatarData(o.data_fim)}</>}</span>
                        {cobre(o) && ["enviado", "aceito"].includes(o.status) && <span className="block font-bold text-aviso">Cobre os mesmos dias</span>}
                      </span>
                      <Status status={o.status} retirado={o.retirado} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h2 className="text-lg font-bold">Histórico</h2>
            <ol className="mt-2 space-y-2 text-sm">
              {eventos.map((ev, i) => (
                <li key={i} className="flex justify-between gap-3 border-b border-linha/70 pb-2">
                  <span><strong className="text-marinho">{EVENTO[ev.tipo] ?? ev.tipo}</strong>{ev.usuario && <span className="text-suave"> · {ev.usuario}</span>}</span>
                  <span className="whitespace-nowrap text-suave tabular-nums">{fmt(ev.em)}</span>
                </li>
              ))}
            </ol>
          </section>

          {acessos.length > 0 && (
            <details className="text-sm">
              <summary className="min-h-9 cursor-pointer font-bold text-marinho">Quem abriu ou baixou o documento</summary>
              <ul className="mt-2 space-y-2">
                {acessos.map((x, i) => (
                  <li key={i} className="flex justify-between gap-3 border-b border-linha/70 pb-2">
                    <span><strong className="text-marinho">{x.quem}</strong><span className="text-suave"> · {ACESSO[x.acao] ?? x.acao}</span></span>
                    <span className="whitespace-nowrap text-suave tabular-nums">{fmt(x.em)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>
      </div>
    </main>
  );
}
