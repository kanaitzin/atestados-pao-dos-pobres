import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirAprendiz } from "@/lib/sessao";
import { detalheEnvio } from "@/lib/consultas";
import { diasEntre, formatarData } from "@/lib/regras";
import { Status } from "@/components/Status";

export const metadata: Metadata = { title: "Comprovante" };

const ROTULO_EVENTO: Record<string, string> = {
  enviado: "Você enviou", reenviado: "Você reenviou", aceito: "Secretaria aceitou",
  correcao: "Secretaria pediu correção", recusado: "Secretaria recusou", retirado: "Secretaria aceitou", devolvido: "Secretaria aceitou",
  reaberto: "Secretaria está conferindo de novo",
};

export default async function Comprovante({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const a = await exigirAprendiz();
  const [{ id }, { novo }] = await Promise.all([params, searchParams]);
  const d = await detalheEnvio(id);
  if (!d || d.envio.aprendiz_id !== a.id) notFound();
  const { envio: e, arquivos, eventos } = d;
  const dias = diasEntre(e.data_inicio, e.data_fim);
  const fmt = (dt: Date) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(dt);
  // O aprendiz não precisa saber da retirada interna: para ele, "aceito" é o fim.
  const historico = eventos.filter((ev, i, l) => !(["retirado", "devolvido"].includes(ev.tipo)) || !l.slice(0, i).some((x) => x.tipo === "aceito"));

  return (
    <main>
      {!novo && <h1 className="sr-only">Comprovante {e.protocolo}</h1>}
      {novo && (
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-extrabold">Recebido!</h1>
          <p className="mt-1 text-suave">Guarde o número do protocolo. Você também acompanha tudo em “Meus envios”.</p>
        </div>
      )}

      <article className={`relative overflow-hidden rounded-3xl bg-white shadow-[0_1px_0_#d6e0eb,0_18px_40px_-24px_rgba(0,50,98,.45)] ${novo ? "animate-[sair-do-envelope_.7s_cubic-bezier(.2,.8,.2,1)_both]" : ""}`}>
        <div className="bg-marinho px-6 pb-7 pt-6 text-white">
          <p className="text-sm text-white/75">Protocolo</p>
          <p className="font-titulo whitespace-nowrap text-[clamp(1.5rem,8.2vw,2.25rem)] font-extrabold leading-none tracking-tight">{e.protocolo}</p>
          <p className="mt-3 text-sm text-white/75">Enviado em {fmt(e.criado_em)}</p>
        </div>
        {/* Picote do canhoto */}
        <div aria-hidden className="relative h-5 bg-white">
          <span className="absolute -left-3 top-0 size-6 -translate-y-1/2 rounded-full bg-fundo" />
          <span className="absolute -right-3 top-0 size-6 -translate-y-1/2 rounded-full bg-fundo" />
          <span className="absolute inset-x-6 top-0 border-t-2 border-dashed border-linha" />
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 pb-6">
          <div className="col-span-2">
            <dt className="text-sm text-suave">Aprendiz</dt>
            <dd className="font-bold text-marinho">{e.nome}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-sm text-suave">Documento</dt>
            <dd className="font-bold text-marinho">{e.tipo}{e.descricao_outros ? `: ${e.descricao_outros}` : ""}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Período</dt>
            <dd className="font-bold text-marinho">{e.data_inicio === e.data_fim ? formatarData(e.data_inicio) : `${formatarData(e.data_inicio)} a ${formatarData(e.data_fim)}`}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Dias</dt>
            <dd className="font-bold text-marinho">{dias}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Turma</dt>
            <dd className="font-bold text-marinho">{e.turma ?? "Sem turma"}</dd>
          </div>
          <div>
            <dt className="text-sm text-suave">Arquivos</dt>
            <dd className="font-bold text-marinho">{arquivos.length || "apagados (prazo de guarda)"}</dd>
          </div>
          <div className="col-span-2 border-t border-linha pt-4">
            <dt className="sr-only">Situação</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <Status status={e.status} />
              {!e.no_prazo && <span className="rounded-full bg-aviso-fundo px-2.5 py-0.5 text-sm font-bold text-aviso">Enviado fora do prazo de 48h</span>}
            </dd>
          </div>
        </dl>
      </article>

      {e.status === "correcao" && !e.expurgado_em && (
        <div className="mt-6 rounded-2xl border border-aviso/30 bg-aviso-fundo p-5">
          <p className="font-bold text-aviso">A secretaria pediu uma correção</p>
          {e.motivo_status && <p className="mt-1">“{e.motivo_status}”</p>}
          <Link href={`/aprendiz/enviar?corrigir=${e.id}`} className="botao-primario mt-4 w-full">Mandar o documento de novo</Link>
        </div>
      )}
      {e.status === "recusado" && (
        <div className="mt-6 rounded-2xl bg-erro-fundo p-5 text-erro">
          <p className="font-bold">Documento recusado</p>
          <p className="mt-1 text-tinta">{e.motivo_status && `“${e.motivo_status}” `}Se tiver dúvida, fale com a secretaria.</p>
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-xl font-bold">Andamento</h2>
        <ol className="mt-3 border-l-2 border-linha pl-5">
          {historico.map((ev, i) => (
            <li key={i} className="relative pb-4">
              <span aria-hidden className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-azul ring-4 ring-fundo" />
              <p className="font-bold text-marinho">{ROTULO_EVENTO[ev.tipo] ?? ev.tipo}</p>
              <p className="text-sm text-suave">{fmt(ev.em)}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-6 grid gap-3">
        <Link href="/aprendiz/enviar" className="botao-secundario">Enviar outro documento</Link>
        <Link href="/aprendiz" className="botao-secundario">Ver todos os meus envios</Link>
      </div>
    </main>
  );
}
