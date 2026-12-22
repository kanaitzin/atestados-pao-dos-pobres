import { BaixarDeclaracao, FormComparecimento, FormFaltas } from "@/components/BaixarDeclaracao";
import { SeloAssinatura } from "@/components/SeloAssinatura";
import { FormAcao } from "@/components/FormAcao";
import { FALTA, TITULOS, linhasDaDeclaracao, type montarDeclaracao } from "@/lib/declaracao";
import type { Emitida } from "@/lib/declaracao-servidor";
import { formatarData } from "@/lib/regras";
import { anularDeclaracao, pedirAssinaturaEquipe } from "../../actions";

/** Declarações na ficha: emitir as três, baixar de novo uma antiga e anular a que saiu errada. */
export function Declaracoes({ id, hoje, matricula, emitidas }: { id: string; hoje: string; matricula: ReturnType<typeof montarDeclaracao>; emitidas: Emitida[] }) {
  return (
    <section aria-labelledby="declaracoes" className="mt-8 cartao divide-y divide-linha px-5">
      <div className="py-5">
        <h3 id="declaracoes" className="text-lg font-bold">Declarações</h3>
        <p className="text-suave">A de matrícula e a de faltas, o aprendiz também baixa pelo celular. A de comparecimento aparece para ele depois que vocês fazem aqui.</p>
      </div>
      <div className="py-5">
        <h4 className="mb-1 font-bold text-marinho">Matrícula</h4>
        {"falta" in matricula ? <p className="text-aviso">{FALTA.equipe[matricula.falta]}</p> : (
          <>
            <p className="mb-3 text-suave">{linhasDaDeclaracao(matricula.dados).slice(0, 4).map(([, t]) => t).join(" · ")}</p>
            <BaixarDeclaracao href={`/api/declaracao?aprendiz=${id}`} rotulo="Baixar matrícula (PDF)" className="botao-secundario" />
          </>
        )}
      </div>
      <div className="py-5">
        <h4 className="mb-2 font-bold text-marinho">Comparecimento</h4>
        <FormComparecimento hoje={hoje} aprendiz={id} />
      </div>
      <div className="py-5">
        <h4 className="mb-2 font-bold text-marinho">Faltas justificadas</h4>
        <FormFaltas hoje={hoje} aprendiz={id} />
      </div>
      {emitidas.length > 0 && (
        <details className="py-5">
          <summary className="cursor-pointer font-bold text-marinho">Já emitidas ({emitidas.length})</summary>
          <ul className="mt-2 divide-y divide-linha/70">
            {emitidas.map((d) => {
              const qual = `${TITULOS[d.tipo]}, ${d.resumo}`;
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className={d.anulada ? "text-suave line-through" : "font-bold text-marinho"}>{TITULOS[d.tipo]}</p>
                    <p className="text-suave">{d.resumo}</p>
                    <p className="text-suave">{formatarData(d.emitida_em)}, por {d.por ?? "aprendiz"}. Código <span className="whitespace-nowrap">{d.codigo}</span></p>
                    {!d.anulada && <p className="mt-1"><SeloAssinatura d={d} />{d.assinatura && <span className="text-suave"> por {d.assinatura.nome}</span>}</p>}
                  </div>
                  {d.anulada ? <span className="rounded-full bg-erro-fundo px-2.5 py-0.5 font-bold text-erro">Anulada</span> : (
                    <div className="flex flex-wrap items-start gap-2">
                      <div><BaixarDeclaracao href={`/api/declaracao?aprendiz=${id}&id=${d.id}`} rotulo="Baixar" nome={`Baixar ${qual}`} className="botao-secundario min-h-10 px-4 text-sm" /></div>
                      {!d.pedida && (
                        <FormAcao acao={pedirAssinaturaEquipe}>
                          <input type="hidden" name="id" value={d.id} />
                          <button aria-label={`Pedir assinatura: ${qual}`} className="botao-secundario min-h-10 px-4 text-sm">Pedir assinatura</button>
                        </FormAcao>
                      )}
                      <details>
                        <summary aria-label={`Anular ${qual}`} className="botao-perigo min-h-10 cursor-pointer list-none px-4 text-sm [&::-webkit-details-marker]:hidden">Anular</summary>
                        <FormAcao acao={anularDeclaracao} className="mt-2 max-w-64">
                          <input type="hidden" name="id" value={d.id} />
                          <p>Quem conferir o código vai ver que ela foi anulada. Não dá para desfazer.</p>
                          <button className="botao-perigo mt-2 min-h-10 px-4 text-sm">Confirmar anulação</button>
                        </FormAcao>
                      </details>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
