"use client";
import { MenuBaixar, TresFormatos, useBaixar } from "../MenuBaixar";

const endereco = (dados: Record<string, string>) => `/api/equipe/relatorio?${new URLSearchParams(dados)}`;

/** Downloads do mês: um arquivo por empresa (para o RH) e o resumo (uso interno). Com uma empresa escolhida, só o dela. */
export function BaixarRelatorio({ mes, empresa, vazio }: { mes: string; empresa?: { chave: string; nome: string }; vazio: boolean }) {
  return (
    <MenuBaixar rotulo="Baixar relatório" destaque desativado={vazio} espera="Leva alguns segundos.">
      {(baixar) => empresa ? (
        <>
          <p className="px-2 pb-2 text-sm font-bold text-suave">Relatório de {empresa.nome}</p>
          <TresFormatos oQue="Relatório da empresa" escolher={(formato, rotulo) => baixar(endereco({ mes, formato, tipo: "empresa", empresa: empresa.chave }), rotulo, `Relatório.${formato}`)} />
        </>
      ) : (
        <>
          <p className="px-2 font-bold text-marinho">Um arquivo por empresa</p>
          <p className="px-2 pb-2 text-sm text-suave">Um ZIP para mandar ao RH: cada arquivo tem só os aprendizes daquela empresa.</p>
          <TresFormatos oQue="Um arquivo por empresa" escolher={(formato, rotulo) => baixar(endereco({ mes, formato, tipo: "empresas" }), rotulo, "Relatórios.zip")} />
          <p className="mt-3 border-t border-linha px-2 pt-3 font-bold text-marinho">Resumo de todas as empresas</p>
          <p className="px-2 pb-2 text-sm text-suave">Só os totais, sem nomes de aprendizes. Para uso interno.</p>
          <TresFormatos oQue="Resumo de todas as empresas" escolher={(formato, rotulo) => baixar(endereco({ mes, formato, tipo: "resumo" }), rotulo, `Resumo.${formato}`)} />
        </>
      )}
    </MenuBaixar>
  );
}

/** Atalho na linha da empresa. */
export function BaixarDaEmpresa({ mes, chave, nome }: { mes: string; chave: string; nome: string }) {
  const { preparando, erro, baixar } = useBaixar();
  return (
    <div className="md:text-center">
      <div className="inline-flex gap-2">
        {[["pdf", "PDF"], ["xlsx", "Excel"]].map(([formato, rotulo]) => (
          <button key={formato} type="button" disabled={!!preparando} aria-label={`${rotulo} de ${nome}`}
            onClick={() => baixar(endereco({ mes, formato, tipo: "empresa", empresa: chave }), rotulo, `Relatório.${formato}`)}
            className="botao-secundario min-h-10 px-3 text-sm">
            {preparando === rotulo ? "Preparando…" : rotulo}
          </button>
        ))}
      </div>
      {erro && <p role="alert" className="mt-1 max-w-60 rounded-lg bg-erro-fundo px-3 py-2 text-left text-erro md:mx-auto">{erro}</p>}
    </div>
  );
}
