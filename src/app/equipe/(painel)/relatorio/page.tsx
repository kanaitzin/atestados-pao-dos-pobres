import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { listarDoMes, opcoesDoRelatorio } from "@/lib/consultas";
import { formatarData, plural } from "@/lib/regras";
import { SEM_EMPRESA, apurarMes, limitesDoMes, mesAnterior, mesAtual, mesValido, mesesParaEscolher, nomeDoMes, pendentesDoMes, totais, type AprendizDoMes, type DocumentoDoMes, type EmpresaDoMes } from "@/lib/relatorio-mensal";
import { exigirEquipe } from "@/lib/sessao";
import { BaixarDaEmpresa, BaixarRelatorio } from "./BaixarRelatorio";

export const metadata: Metadata = { title: "Relatório mensal" };

const CAMINHO = "/equipe/relatorio";
const SO_COMPUTADOR = "hidden px-3 py-2.5 md:table-cell";
const NUMERO = `${SO_COMPUTADOR} text-right tabular-nums`;
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

export default async function RelatorioMensal({ searchParams }: { searchParams: Promise<{ mes?: string | string[]; empresa?: string | string[] }> }) {
  await exigirEquipe();
  const f = await searchParams;
  const mes = mesValido(f.mes) ? f.mes : mesAtual();
  const [envios, opcoes] = await Promise.all([listarDoMes(mes), opcoesDoRelatorio()]);
  const todas = apurarMes(envios, mes);

  // Empresas do cadastro e as que têm documento no mês, mesmo que já estejam inativas
  const nomes = new Map([...opcoes.empresas.map((e) => [e.id, e.nome] as const), ...todas.map((e) => [e.chave, e.nome] as const)]);
  const chave = typeof f.empresa === "string" && nomes.has(f.empresa) ? f.empresa : undefined;
  const empresa = todas.find((e) => e.chave === chave);
  const nomeDaEmpresa = chave ? nomes.get(chave)! : null;
  const pendentes = pendentesDoMes(envios, chave);
  const { de, ate } = limitesDoMes(mes);
  const naLista = (lista: string) => `/equipe/${lista}?${new URLSearchParams({ de, ate, ...(chave && chave !== SEM_EMPRESA ? { empresa: chave } : {}) })}`;
  const endereco = (outro: { mes?: string; empresa?: string }) => `${CAMINHO}?${new URLSearchParams({ mes, ...outro })}`;
  const atalhos = [{ rotulo: "Este mês", mes: mesAtual() }, { rotulo: "Mês passado", mes: mesAnterior(mesAtual()) }];

  return (
    <main>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Relatório mensal</h1>
          <p className="mt-1 max-w-2xl text-suave">Afastamentos com documento aceito, somados por empresa.</p>
        </div>
        <BaixarRelatorio key={`${mes} ${chave ?? ""}`} mes={mes} empresa={chave ? { chave, nome: nomeDaEmpresa! } : undefined} vazio={chave ? !empresa : !todas.length} />
      </header>

      <div className="mt-5 rounded-2xl border border-linha bg-white p-4">
        <Form action={CAMINHO} role="search" aria-label="Escolher o mês e a empresa" className="grid gap-3 sm:grid-cols-[1fr_1.6fr_auto] lg:max-w-3xl">
          <div>
            <label htmlFor="mes" className="mb-1 block text-sm font-bold text-marinho">Mês</label>
            <select key={mes} id="mes" name="mes" defaultValue={mes} className="campo min-h-10 px-3 text-sm">
              {mesesParaEscolher(opcoes.primeiro, mes).map((m) => <option key={m} value={m}>{maiuscula(nomeDoMes(m))}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="empresa" className="mb-1 block text-sm font-bold text-marinho">Empresa</label>
            <select key={chave ?? ""} id="empresa" name="empresa" defaultValue={chave ?? ""} className="campo min-h-10 px-3 text-sm">
              <option value="">Todas</option>
              {[...nomes].sort(([, a], [, b]) => a.localeCompare(b, "pt-BR")).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </div>
          <div className="flex items-end"><button className="botao-primario min-h-10 flex-1 px-5 text-sm">Mostrar</button></div>
        </Form>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-suave">Período rápido:</span>
          {atalhos.map((a) => (
            <Link key={a.rotulo} href={endereco({ mes: a.mes, ...(chave ? { empresa: chave } : {}) })} aria-current={a.mes === mes ? "true" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full border px-3 font-bold ${a.mes === mes ? "border-azul bg-azul text-white" : "border-linha text-marinho hover:border-azul"}`}>
              {a.rotulo}
            </Link>
          ))}
        </div>
      </div>

      {pendentes.triagem + pendentes.correcao > 0 && (
        <div className="mt-4 rounded-xl bg-aviso-fundo px-4 py-3 text-sm text-aviso">
          <p className="font-bold">{plural(pendentes.triagem + pendentes.correcao, "documento deste mês ainda não entrou na conta", "documentos deste mês ainda não entraram na conta")}</p>
          <p className="mt-1">
            Só entram os aceitos.
            {pendentes.triagem > 0 && <> <Link href={naLista("triagem")} className="font-bold underline underline-offset-2">Conferir {pendentes.triagem} na Triagem</Link>.</>}
            {pendentes.correcao > 0 && <> <Link href={naLista("aprendiz")} className="font-bold underline underline-offset-2">Ver {pendentes.correcao} com o aprendiz</Link>.</>}
          </p>
        </div>
      )}

      {chave && <Link href={endereco({})} className="mt-5 inline-flex min-h-9 items-center text-sm font-bold text-azul underline underline-offset-2">Voltar para todas as empresas</Link>}
      <h2 className={`${chave ? "mt-1" : "mt-6"} text-xl font-bold`}>{chave ? `${nomeDaEmpresa}, ${nomeDoMes(mes)}` : maiuscula(nomeDoMes(mes))}</h2>
      {(chave ? !empresa : !todas.length) ? (
        <p className="mt-3 rounded-2xl border border-dashed border-linha bg-white px-6 py-10 text-center text-suave">
          Nenhum documento aceito {chave ? "desta empresa " : ""}em {nomeDoMes(mes)}.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-2xl border border-linha bg-white">
          {empresa ? <Aprendizes empresa={empresa} /> : <Empresas empresas={todas} mes={mes} endereco={(e) => endereco({ empresa: e })} />}
        </div>
      )}

      <p className="mt-4 max-w-3xl text-sm text-suave">
        São contados os dias corridos dentro do mês, com fim de semana. Um dia com dois documentos conta uma vez só. Um documento que passa de um mês para o outro aparece nos dois, cada mês com os seus dias. Faltas sem documento não aparecem aqui.
      </p>
    </main>
  );
}

const ForaDoPrazo = ({ n }: { n: number }) =>
  n ? <span className="rounded-full bg-aviso-fundo px-2 py-0.5 font-bold text-aviso">{n}</span> : <span className="text-suave">0</span>;

/** No celular, os números ficam embaixo do nome, sem rolar para o lado. */
function Numeros({ aprendizes, documentos, dias, foraDoPrazo }: { aprendizes?: number; documentos: number; dias: number; foraDoPrazo: number }) {
  return (
    <div className="mt-1 space-y-0.5 font-normal md:hidden">
      <p className="tabular-nums">{plural(dias, "dia", "dias")} · {plural(documentos, "documento", "documentos")}{aprendizes !== undefined && ` · ${plural(aprendizes, "aprendiz", "aprendizes")}`}</p>
      {foraDoPrazo > 0 && <p className="text-aviso">{foraDoPrazo} fora do prazo</p>}
    </div>
  );
}

function Empresas({ empresas, mes, endereco }: { empresas: EmpresaDoMes[]; mes: string; endereco: (chave: string) => string }) {
  const t = totais(empresas);
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-linha bg-fundo text-marinho">
        <tr>
          <th className="px-3 py-3">Empresa</th>
          <th className={NUMERO}>Aprendizes</th><th className={NUMERO}>Documentos</th><th className={NUMERO}>Dias no mês</th><th className={NUMERO}>Fora do prazo</th>
          <th className={`${SO_COMPUTADOR} text-right`}>Baixar</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-linha/70">
        {empresas.map((e) => (
          <tr key={e.chave} className="hover:bg-azul-claro/30">
            <td className="px-3 py-2.5">
              <Link href={endereco(e.chave)} className="text-base font-bold text-marinho underline-offset-2 hover:underline md:text-sm">{e.nome}</Link>
              <Numeros {...e} aprendizes={e.aprendizes.length} />
              <div className="mt-2 md:hidden"><BaixarDaEmpresa mes={mes} chave={e.chave} nome={e.nome} /></div>
            </td>
            <td className={NUMERO}>{e.aprendizes.length}</td>
            <td className={NUMERO}>{e.documentos}</td>
            <td className={`${NUMERO} font-bold`}>{e.dias}</td>
            <td className={NUMERO}><ForaDoPrazo n={e.foraDoPrazo} /></td>
            <td className={SO_COMPUTADOR}><BaixarDaEmpresa mes={mes} chave={e.chave} nome={e.nome} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t border-linha bg-azul-claro/50 font-bold text-marinho">
        <tr>
          <th scope="row" className="px-3 py-3">Total<Numeros {...t} /></th>
          <td className={NUMERO}>{t.aprendizes}</td><td className={NUMERO}>{t.documentos}</td><td className={NUMERO}>{t.dias}</td><td className={NUMERO}>{t.foraDoPrazo}</td>
          <td className={SO_COMPUTADOR} />
        </tr>
      </tfoot>
    </table>
  );
}

function Documentos({ documentos }: { documentos: DocumentoDoMes[] }) {
  return (
    <ul className="space-y-1">
      {documentos.map((d) => (
        <li key={d.id}>
          <Link href={`/equipe/envio/${d.id}`} className="font-bold text-azul underline-offset-2 hover:underline">{d.tipo}</Link>{" "}
          <span className="tabular-nums">{formatarData(d.data_inicio)}{d.data_fim !== d.data_inicio && ` a ${formatarData(d.data_fim)}`}</span>
          <span className="text-suave"> · {plural(d.dias, "dia", "dias")}{d.parcial && " neste mês"}</span>
          {!d.no_prazo && <span className="text-aviso"> · fora do prazo</span>}
        </li>
      ))}
    </ul>
  );
}

function Aprendizes({ empresa }: { empresa: EmpresaDoMes }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-linha bg-fundo text-marinho">
        <tr>
          <th className="px-3 py-3">Aprendiz</th><th className={SO_COMPUTADOR}>Turma</th><th className={SO_COMPUTADOR}>Documentos do mês</th>
          <th className={NUMERO}>Dias no mês</th><th className={NUMERO}>Fora do prazo</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-linha/70">
        {empresa.aprendizes.map((a: AprendizDoMes) => (
          <tr key={a.id} className="align-top hover:bg-azul-claro/30">
            <td className="px-3 py-2.5">
              <Link href={`/equipe/cadastros/aprendizes/${a.id}`} className="text-base font-bold text-marinho underline-offset-2 hover:underline md:text-sm">{a.nome}</Link>
              <Numeros documentos={a.documentos.length} dias={a.dias} foraDoPrazo={0} />
              <div className="mt-1 space-y-1 md:hidden"><p className="text-suave">{a.turma ?? "Sem turma"}</p><Documentos documentos={a.documentos} /></div>
            </td>
            <td className={SO_COMPUTADOR}>{a.turma ?? <span className="text-suave">Sem turma</span>}</td>
            <td className={SO_COMPUTADOR}><Documentos documentos={a.documentos} /></td>
            <td className={`${NUMERO} font-bold`}>{a.dias}</td>
            <td className={NUMERO}><ForaDoPrazo n={a.foraDoPrazo} /></td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t border-linha bg-azul-claro/50 font-bold text-marinho">
        <tr>
          <th scope="row" className="px-3 py-3">Total<Numeros {...empresa} aprendizes={empresa.aprendizes.length} /></th>
          <td className={SO_COMPUTADOR} />
          <td className={SO_COMPUTADOR}>{plural(empresa.documentos, "documento", "documentos")}</td>
          <td className={NUMERO}>{empresa.dias}</td><td className={NUMERO}>{empresa.foraDoPrazo}</td>
        </tr>
      </tfoot>
    </table>
  );
}
