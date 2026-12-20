import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";
import { VISOES, listarEnvios, opcoesFiltro, type Filtros, type Visao } from "@/lib/consultas";
import { hojeEmPortoAlegre, somarDias } from "@/lib/regras";
import { FiltrosRecolhiveis } from "./FiltrosRecolhiveis";
import { TabelaEnvios } from "./TabelaEnvios";

export default async function ListaVisao({ params, searchParams }: { params: Promise<{ visao: string }>; searchParams: Promise<Filtros> }) {
  await exigirEquipe();
  const { visao } = await params;
  if (!(visao in VISOES)) notFound();
  const v = visao as Visao;
  const f = await searchParams;
  const [linhas, opcoes] = await Promise.all([listarEnvios(v, f), opcoesFiltro()]);

  const hoje = hojeEmPortoAlegre();
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const inicioMesPassado = `${somarDias(inicioMes, -1).slice(0, 7)}-01`;
  const atalhos = [
    { rotulo: "Este mês", de: inicioMes, ate: somarDias(`${somarDias(inicioMes, 32).slice(0, 7)}-01`, -1) },
    { rotulo: "Mês passado", de: inicioMesPassado, ate: somarDias(inicioMes, -1) },
    { rotulo: "Últimos 7 dias", de: somarDias(hoje, -6), ate: hoje },
  ];
  const qs = (extra: Record<string, string>) => new URLSearchParams({ ...(f as Record<string, string>), ...extra }).toString();
  const temFiltro = Object.values(f).some(Boolean);

  const sel = (nome: keyof Filtros, rotulo: string, itens: { id: string; nome: string }[]) => (
    <div>
      <label htmlFor={nome} className="mb-1 block text-sm font-bold text-marinho">{rotulo}</label>
      <select id={nome} name={nome} defaultValue={f[nome] ?? ""} className="campo min-h-10 px-3 text-sm">
        <option value="">Todos</option>
        {itens.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
      </select>
    </div>
  );

  return (
    <main>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-linha pb-5">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{VISOES[v].titulo}</h1>
          <p className="mt-1 max-w-2xl text-suave">{VISOES[v].descricao}</p>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Baixar esta lista com os documentos">
            <span className="text-sm font-bold text-marinho">Baixar com os documentos:</span>
            {([["pdf_completo", "PDF completo"], ["docx_completo", "Word completo"], ["xlsx_completo", "Excel completo"]] as const).map(([formato, rotulo]) => (
              <a key={formato} href={`/api/equipe/planilha?${qs({ visao: v, formato })}`} className="botao-primario min-h-10 px-4 text-sm" download>
                {rotulo}
              </a>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" role="group" aria-label="Baixar só a lista">
            <span className="text-suave">Só a lista, sem os documentos:</span>
            {([["xlsx", "Excel"], ["docx", "Word"], ["pdf", "PDF"]] as const).map(([formato, rotulo]) => (
              <a key={formato} href={`/api/equipe/planilha?${qs({ visao: v, formato })}`} aria-label={`Só a lista em ${rotulo}`} className="font-bold text-azul underline underline-offset-2" download>
                {rotulo}
              </a>
            ))}
          </div>
        </div>
      </header>

      <form method="get" className="mt-6 rounded-2xl border border-linha bg-white p-4">
        <FiltrosRecolhiveis
          ativos={Object.entries(f).filter(([k, valor]) => k !== "busca" && valor).length}
          busca={
            <div className="sm:col-span-2 xl:col-span-2">
              <label htmlFor="busca" className="mb-1 block text-sm font-bold text-marinho">Nome ou protocolo</label>
              <input id="busca" name="busca" defaultValue={f.busca ?? ""} placeholder="Ex.: Ana ou ATS-2026-000012" className="campo min-h-10 px-3 text-sm" />
            </div>
          }
          campos={
            <>
              <div>
                <label htmlFor="de" className="mb-1 block text-sm font-bold text-marinho">De</label>
                <input id="de" name="de" type="date" defaultValue={f.de ?? ""} className="campo min-h-10 px-3 text-sm" />
              </div>
              <div>
                <label htmlFor="ate" className="mb-1 block text-sm font-bold text-marinho">Até</label>
                <input id="ate" name="ate" type="date" defaultValue={f.ate ?? ""} className="campo min-h-10 px-3 text-sm" />
              </div>
              {sel("curso", "Curso", opcoes.cursos)}
              {sel("turma", "Turma", opcoes.turmas)}
              <div>
                <label htmlFor="turno" className="mb-1 block text-sm font-bold text-marinho">Turno</label>
                <select id="turno" name="turno" defaultValue={f.turno ?? ""} className="campo min-h-10 px-3 text-sm">
                  <option value="">Todos</option><option value="manha">Manhã</option><option value="tarde">Tarde</option>
                </select>
              </div>
              {sel("empresa", "Empresa", opcoes.empresas)}
              {sel("tipo", "Tipo", opcoes.tipos)}
              <div>
                <label htmlFor="prazo" className="mb-1 block text-sm font-bold text-marinho">Prazo de 48h</label>
                <select id="prazo" name="prazo" defaultValue={f.prazo ?? ""} className="campo min-h-10 px-3 text-sm">
                  <option value="">Todos</option><option value="no">No prazo</option><option value="fora">Fora do prazo</option>
                </select>
              </div>
              <div>
                <label htmlFor="ordem" className="mb-1 block text-sm font-bold text-marinho">Ordenar</label>
                <select id="ordem" name="ordem" defaultValue={f.ordem ?? ""} className="campo min-h-10 px-3 text-sm">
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
          acoes={
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2 xl:col-span-2">
              <button className="botao-primario min-h-10 flex-1 text-sm">Filtrar</button>
              {temFiltro && <Link href={`/equipe/${v}`} className="botao-secundario min-h-10 text-sm">Limpar</Link>}
            </div>
          }
          periodo={
            <>
              <span className="text-suave">Período rápido:</span>
              {atalhos.map((a) => (
                <Link key={a.rotulo} href={`/equipe/${v}?${qs({ de: a.de, ate: a.ate })}`}
                  className={`rounded-full border px-3 py-1 font-bold ${f.de === a.de && f.ate === a.ate ? "border-azul bg-azul text-white" : "border-linha text-marinho hover:border-azul"}`}>
                  {a.rotulo}
                </Link>
              ))}
              <span className="text-suave">O período considera qualquer dia coberto pelo documento.</span>
            </>
          }
        />
      </form>

      <TabelaEnvios
        visao={v}
        ordem={f.ordem}
        de={f.de}
        ate={f.ate}
        linhas={linhas.map((l) => ({ ...l, criado_em: l.criado_em.toISOString(), retirado_em: l.retirado_em?.toISOString() ?? null }))}
      />
    </main>
  );
}
