"use client";
import { formatarData, plural } from "@/lib/regras";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { mensagemDaAcao } from "@/components/falhas";
import { importar, type ResultadoImportacao } from "../actions";

const ACAO = {
  novo: { rotulo: "Novo", cor: "bg-ok-fundo text-ok" },
  atualizar: { rotulo: "Atualizar", cor: "bg-neutro-fundo text-neutro" },
  igual: { rotulo: "Sem mudança", cor: "bg-linha/60 text-suave" },
  erro: { rotulo: "Erro", cor: "bg-erro-fundo text-erro" },
};

export function Importador() {
  const [estado, acao, processando] = useActionState<ResultadoImportacao, FormData>(async (antes, f) => {
    try {
      return await importar(antes, f);
    } catch (e) {
      return { previa: antes.previa, erroGeral: mensagemDaAcao(e) }; // a prévia continua na tela para tentar de novo
    }
  }, {});
  const [filtro, setFiltro] = useState<"todos" | "erro" | "idade">("todos");
  // O arquivo fica guardado aqui: o React limpa o formulário depois de cada ação.
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previaDe, setPreviaDe] = useState<File | null>(null);
  const rodar = (confirmar: boolean) => {
    if (!arquivo) return;
    const fd = new FormData();
    fd.set("planilha", arquivo);
    fd.set("confirmar", confirmar ? "1" : "0");
    if (!confirmar) setPreviaDe(arquivo);
    startTransition(() => acao(fd));
  };
  const previaAtual = previaDe === arquivo;
  const previa = previaAtual ? estado.previa ?? [] : [];
  const conta = (a: string) => previa.filter((p) => p.acao === a).length;
  const aplicaveis = conta("novo") + conta("atualizar");
  const idades = previa.filter((p) => p.idade).length;

  if (estado.aplicado) {
    return (
      <div className="mt-6 rounded-2xl bg-ok-fundo p-5 text-ok">
        <p className="text-lg font-bold">Importação concluída</p>
        <p>{plural(estado.aplicado.novos, "novo", "novos")} e {plural(estado.aplicado.atualizados, "atualizado", "atualizados")}.</p>
        <p className="mt-1">Para avisar a turma toda, use a mensagem pronta em <Link href="/equipe/divulgacao" className="font-bold underline underline-offset-2">Divulgação</Link>.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/equipe/cadastros/aprendizes" className="botao-primario min-h-10 text-sm">Ver aprendizes</Link>
          <a href="/equipe/cadastros/importar" className="botao-secundario min-h-10 text-sm">Importar outra planilha</a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); rodar(false); }} className="mt-5">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-dashed border-azul/50 bg-superficie p-4">
        <div className="flex-1">
          <label htmlFor="planilha" className="rotulo">Planilha</label>
          <input id="planilha" name="planilha" type="file" required onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-azul-claro file:px-4 file:py-2 file:font-bold file:text-marinho" />
        </div>
        <button type="submit" disabled={processando || !arquivo} className="botao-secundario min-h-10 text-sm">{processando ? "Lendo…" : "Ver prévia"}</button>
      </div>

      {estado.erroGeral && previaAtual && <p role="alert" className="mt-4 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erroGeral}</p>}

      {previa.length > 0 && (
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {(["novo", "atualizar", "igual", "erro"] as const).map((a) => (
              <span key={a} className={`rounded-full px-3 py-1 font-bold ${ACAO[a].cor}`}>{conta(a)} {ACAO[a].rotulo.toLowerCase()}</span>
            ))}
            {idades > 0 && <span className="rounded-full bg-aviso-fundo px-3 py-1 font-bold text-aviso">{plural(idades, "idade", "idades")} para conferir</span>}
            {idades > 0 && (
              <label className="ml-auto flex items-center gap-2">
                <input type="checkbox" checked={filtro === "idade"} onChange={(e) => setFiltro(e.target.checked ? "idade" : "todos")} className="size-4 accent-azul" /> Mostrar só idades para conferir
              </label>
            )}
            {conta("erro") > 0 && (
              <label className="ml-auto flex items-center gap-2">
                <input type="checkbox" checked={filtro === "erro"} onChange={(e) => setFiltro(e.target.checked ? "erro" : "todos")} className="size-4 accent-azul" /> Mostrar só erros
              </label>
            )}
          </div>
          <div className="mt-3 max-h-[60vh] overflow-auto cartao">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="sticky top-0 border-b border-linha bg-azul-claro text-marinho">
                <tr><th className="px-3 py-2">Linha</th><th className="px-3 py-2">Situação</th><th className="px-3 py-2">Nome</th><th className="px-3 py-2">Turma</th><th className="px-3 py-2">Detalhe</th></tr>
              </thead>
              <tbody className="divide-y divide-linha/70">
                {previa.filter((p) => filtro === "todos" || (filtro === "erro" ? p.acao === "erro" : p.idade)).map((p) => (
                  <tr key={p.linha}>
                    <td className="px-3 py-2 tabular-nums text-suave">{p.linha}</td>
                    <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ACAO[p.acao].cor}`}>{ACAO[p.acao].rotulo}</span></td>
                    <td className="px-3 py-2">{p.nome || <span className="text-suave">(vazio)</span>}</td>
                    <td className="px-3 py-2">{p.turma}</td>
                    <td className="px-3 py-2 text-suave">{p.acao === "erro" ? <span className="text-erro">{p.erros.join(" · ")}</span> : p.mudancas.length ? `Muda: ${p.mudancas.join(", ")}` : ""}
                      {p.idade && <span className="block font-bold text-aviso">{p.idade} (nascimento em {formatarData(p.nascimento!)}): confira a data</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {idades > 0 && (
            <p className="mt-4 rounded-xl bg-aviso-fundo px-4 py-3 text-aviso">
              {idades === 1 ? "1 pessoa tem" : `${idades} pessoas têm`} idade fora de 14 a 24 anos. Se as datas estiverem certas, é só importar.
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => rodar(true)} disabled={processando || aplicaveis === 0} className="botao-primario">
              {processando ? "Importando…" : `Importar ${plural(aplicaveis, "aprendiz", "aprendizes")}`}
            </button>
            {conta("erro") > 0 && <p className="text-sm text-suave">{conta("erro") === 1 ? "A linha com erro fica" : `As ${conta("erro")} linhas com erro ficam`} de fora. Corrija na planilha e importe de novo.</p>}
          </div>
        </div>
      )}
    </form>
  );
}
