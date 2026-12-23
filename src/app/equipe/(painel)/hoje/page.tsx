import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { Selo } from "@/components/Status";
import { DIAS_ATENCAO, afastadosHoje, filasDeHoje, haQuanto, type Fila } from "@/lib/hoje";
import { formatarData, hojeEmPortoAlegre, plural } from "@/lib/regras";
import { exigirEquipe } from "@/lib/sessao";
import { AtualizarSozinho } from "../[visao]/AtualizarSozinho";

export const metadata: Metadata = { title: "Hoje" };

type Cartao = { fila: Fila; titulo: string; vazio: string; abrir: string; href: string; ajuda?: string; item?: (id: string) => string };
const envio = (id: string) => `/equipe/envio/${id}`;
const CARTOES: Cartao[] = [
  { fila: "triagem", titulo: "Conferir documentos", vazio: "Nenhum documento novo para conferir.", abrir: "Abrir a Triagem", href: "/equipe/triagem", item: envio },
  { fila: "retirada", titulo: "Mandar às empresas", vazio: "Nenhum documento aceito esperando envio.", abrir: "Abrir Aceitos", href: "/equipe/retirada", item: envio },
  { fila: "pedidos", titulo: "Responder pedidos", vazio: "Nenhum pedido esperando resposta.", abrir: "Abrir Pedidos", href: "/equipe/pedidos" },
  { fila: "assinaturas", titulo: "Assinar declarações", vazio: "Nenhuma declaração esperando sua assinatura.", abrir: "Abrir Assinaturas", href: "/equipe/assinaturas" },
  { fila: "correcoes", titulo: "Correções paradas", vazio: `Ninguém está há ${DIAS_ATENCAO} dias ou mais sem reenviar.`, abrir: "Abrir Com o aprendiz", href: "/equipe/aprendiz", item: envio, ajuda: "A pessoa ainda não reenviou o documento. Vale chamar." },
];

export default async function Hoje() {
  const u = await exigirEquipe();
  const [filas, afastados] = await Promise.all([filasDeHoje(), afastadosHoje()]);
  // Assinar é só de quem foi autorizado: para os outros, o cartão seria uma cobrança que não podem resolver
  const cartoes = CARTOES.filter((c) => c.fila !== "assinaturas" || u.assina_como);
  const total = cartoes.reduce((n, c) => n + filas[c.fila].total, 0);
  return (
    <main>
      <Cabecalho titulo="Hoje" descricao={total ? `${total === 1 ? "1 item espera" : `${total.toLocaleString("pt-BR")} itens esperam`} você. Em cada quadro, os mais antigos vêm primeiro.` : "Tudo em dia. Nada esperando você."} />
      <AtualizarSozinho />
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        {cartoes.map((c) => {
          const { total: n, itens } = filas[c.fila];
          return (
            <section key={c.fila} aria-labelledby={`f-${c.fila}`} className="cartao p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 id={`f-${c.fila}`} className="text-xl font-extrabold">{c.titulo}</h2>
                <p className={`font-titulo text-3xl font-extrabold tabular-nums ${n ? "text-marinho" : "text-suave"}`}>{n}</p>
              </div>
              {n === 0 ? <p className="mt-1 text-suave">{c.vazio}</p> : (
                <>
                  {c.ajuda && <p className="mt-1 text-sm text-suave">{c.ajuda}</p>}
                  <ul className="mt-2 divide-y divide-linha">
                    {itens.map((i) => (
                      <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          {c.item ? <Link href={c.item(i.id)} className="font-bold text-marinho hover:underline">{i.nome}</Link> : <p className="font-bold text-marinho">{i.nome}</p>}
                          <p className="text-sm text-suave">{i.assunto}{c.fila === "correcoes" && i.sem_email && " · sem e-mail no cadastro"}</p>
                        </div>
                        <Selo tom={i.dias >= DIAS_ATENCAO ? "aviso" : "neutro"}>{haQuanto(i.dias)}</Selo>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <Link href={c.href} className="botao-secundario min-h-10 px-4 text-sm">{c.abrir}</Link>
                    {n > itens.length && <p className="text-sm text-suave">e mais {n - itens.length}</p>}
                  </div>
                </>
              )}
            </section>
          );
        })}
        <section aria-labelledby="afastados" className="cartao p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="afastados" className="text-xl font-extrabold">Afastados hoje</h2>
            <p className={`font-titulo text-3xl font-extrabold tabular-nums ${afastados.length ? "text-marinho" : "text-suave"}`}>{afastados.length}</p>
          </div>
          {afastados.length === 0 ? <p className="mt-1 text-suave">Ninguém com documento aceito para hoje.</p> : (
            <>
              <p className="mt-1 text-sm text-suave">{plural(afastados.length, "aprendiz", "aprendizes")} com documento aceito que cobre o dia de hoje.</p>
              <ul className="mt-2 max-h-72 divide-y divide-linha overflow-y-auto" tabIndex={0} aria-label="Afastados hoje">
                {afastados.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <Link href={envio(a.id)} className="font-bold text-marinho hover:underline">{a.nome}</Link>
                      <p className="text-sm text-suave">{[a.turma, a.empresa].filter(Boolean).join(" · ") || "Sem turma"}</p>
                    </div>
                    <p className="whitespace-nowrap text-sm text-suave">{a.ate === hojeEmPortoAlegre() ? "só até hoje" : `até ${formatarData(a.ate).slice(0, 5)}`}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
