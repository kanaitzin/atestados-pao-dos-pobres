import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";
import { LIMITE_LISTA, VISOES, contarEnvios, limparFiltros, listarEnvios, opcoesFiltro, type Filtros, type Visao } from "@/lib/consultas";
import { dataValida, hojeEmPortoAlegre, somarDias } from "@/lib/regras";
import { AtualizarSozinho } from "./AtualizarSozinho";
import { BaixarLista } from "./BaixarLista";
import { FormFiltros } from "./FormFiltros";
import { TabelaEnvios } from "./TabelaEnvios";

export async function generateMetadata({ params }: { params: Promise<{ visao: string }> }): Promise<Metadata> {
  const { visao } = await params;
  return visao in VISOES ? { title: VISOES[visao as Visao].titulo } : {};
}

export default async function ListaVisao({ params, searchParams }: { params: Promise<{ visao: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirEquipe();
  const { visao } = await params;
  if (!(visao in VISOES)) notFound();
  const v = visao as Visao;
  const f = limparFiltros(await searchParams);
  if (!dataValida(f.de)) delete f.de;
  if (!dataValida(f.ate)) delete f.ate;
  const [linhas, opcoes] = await Promise.all([listarEnvios(v, f), opcoesFiltro()]);
  const total = linhas.length < LIMITE_LISTA ? linhas.length : await contarEnvios(v, f);

  const hoje = hojeEmPortoAlegre();
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const inicioMesPassado = `${somarDias(inicioMes, -1).slice(0, 7)}-01`;
  const atalhos = [
    { rotulo: "Este mês", de: inicioMes, ate: somarDias(`${somarDias(inicioMes, 32).slice(0, 7)}-01`, -1) },
    { rotulo: "Mês passado", de: inicioMesPassado, ate: somarDias(inicioMes, -1) },
    { rotulo: "Últimos 7 dias", de: somarDias(hoje, -6), ate: hoje },
  ];
  const qs = (extra: Record<string, string>) => new URLSearchParams({ ...(f as Record<string, string>), ...extra }).toString();
  const consulta = qs({});
  const ativo = (campos: (keyof Filtros)[]) => campos.filter((c) => f[c]).length;

  const sel = (nome: keyof Filtros, rotulo: string, itens: { id: string; nome: string }[], todos = "Todos") => (
    <div>
      <label htmlFor={nome} className="mb-1 block text-sm font-bold text-marinho">{rotulo}</label>
      <select key={f[nome] ?? ""} id={nome} name={nome} defaultValue={f[nome] ?? ""} className="campo min-h-10 px-3 text-sm">
        <option value="">{todos}</option>
        {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
      </select>
    </div>
  );

  return (
    <main>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{VISOES[v].titulo}</h1>
          <p className="mt-1 max-w-2xl text-suave">{VISOES[v].descricao}</p>
        </div>
        <BaixarLista consulta={qs({ visao: v })} total={total} destaque={v !== "triagem"} />
      </header>

      <FormFiltros
        caminho={`/equipe/${v}`}
        ativos={ativo(["de", "ate", "curso", "turma", "turno", "empresa", "tipo", "prazo", "ordem"])}
        ativosExtras={ativo(["curso", "turno", "tipo", "prazo"])}
        busca={
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="busca" className="mb-1 block text-sm font-bold text-marinho">Nome, CPF ou protocolo</label>
            <input key={f.busca ?? ""} id="busca" name="busca" type="search" defaultValue={f.busca ?? ""} placeholder="Ex.: Ana Souza" className="campo min-h-10 px-3 text-sm" />
          </div>
        }
        principais={
          <>
              <div>
                <label htmlFor="de" className="mb-1 block text-sm font-bold text-marinho">De</label>
                <input key={f.de ?? ""} id="de" name="de" type="date" defaultValue={f.de ?? ""} className="campo min-h-10 px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="ate" className="mb-1 block text-sm font-bold text-marinho">Até</label>
                <input key={f.ate ?? ""} id="ate" name="ate" type="date" defaultValue={f.ate ?? ""} className="campo min-h-10 px-3 text-sm" />
              </div>
            {sel("turma", "Turma", opcoes.turmas, "Todas")}
            {sel("empresa", "Empresa", opcoes.empresas, "Todas")}
            <div>
              <label htmlFor="ordem" className="mb-1 block text-sm font-bold text-marinho">Ordenar</label>
              <select key={f.ordem ?? ""} id="ordem" name="ordem" defaultValue={f.ordem ?? ""} className="campo min-h-10 px-3 text-sm">
                <option value="">Padrão ({VISOES[v].ordemRotulo})</option>
                <option value="nome">Nome do aprendiz (A a Z)</option>
                <option value="antigos">Data do atestado, mais antigos primeiro</option>
                <option value="recentes">Data do atestado, mais recentes primeiro</option>
                <option value="empresa_nome">Por empresa, nomes de A a Z</option>
                <option value="empresa_data">Por empresa, pela data do atestado</option>
              </select>
            </div>
          </>
        }
        extras={
          <>
            {sel("curso", "Curso", opcoes.cursos)}
            {sel("turno", "Turno", [{ id: "manha", nome: "Manhã" }, { id: "tarde", nome: "Tarde" }])}
            {sel("tipo", "Tipo de documento", opcoes.tipos)}
            {sel("prazo", "Prazo de 48h", [{ id: "no", nome: "No prazo" }, { id: "fora", nome: "Fora do prazo" }])}
          </>
        }
        limpar={consulta && <Link href={`/equipe/${v}`} className="botao-secundario min-h-10 px-3 text-sm">Limpar</Link>}
        periodo={
          <>
            <span className="text-suave sm:ml-2">Período rápido:</span>
            {atalhos.map((a) => (
              <Link key={a.rotulo} href={`/equipe/${v}?${qs({ de: a.de, ate: a.ate })}`} aria-current={f.de === a.de && f.ate === a.ate ? "true" : undefined}
                className={`inline-flex min-h-9 items-center rounded-full border px-3 font-bold ${f.de === a.de && f.ate === a.ate ? "border-azul bg-azul text-white" : "border-linha text-marinho hover:border-azul"}`}>
                {a.rotulo}
              </Link>
            ))}
          </>
        }
      />

      <AtualizarSozinho />
      <TabelaEnvios
        key={v}
        visao={v}
        total={total}
        ano={hoje.slice(0, 4)}
        consulta={consulta}
        ordem={f.ordem}
        de={f.de}
        ate={f.ate}
        linhas={linhas.map((l) => ({ ...l, criado_em: l.criado_em.toISOString(), retirado_em: l.retirado_em?.toISOString() ?? null }))}
      />
    </main>
  );
}
