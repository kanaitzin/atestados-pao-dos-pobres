"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { baixarResposta, mensagemDeErro, prazoDoDownload } from "@/app/equipe/(painel)/baixar";
import { ATIVIDADES } from "@/lib/declaracao";

/** Pede a declaração ao servidor, baixa e atualiza a lista das já emitidas. */
function useBaixar() {
  const router = useRouter();
  const [estado, setEstado] = useState<{ gerando?: boolean; erro?: string; pronto?: boolean }>({});
  const baixar = async (url: string, corpo?: unknown) => {
    setEstado({ gerando: true });
    try {
      const pedido = corpo ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) } : {};
      await baixarResposta(await fetch(url, { ...pedido, signal: prazoDoDownload() }), "Declaração.pdf");
      setEstado({ pronto: true });
      router.refresh();
    } catch (e) {
      setEstado({ erro: mensagemDeErro(e) });
    }
  };
  const avisos = (
    <>
      <p role="status" className="text-sm text-suave [&:not(:empty)]:mt-2">{estado.pronto && "Pronto! O arquivo está nos downloads do seu aparelho."}</p>
      {estado.erro && <p role="alert" className="mt-2 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
    </>
  );
  return { baixar, gerando: estado.gerando, avisos };
}

export function BaixarDeclaracao({ href, className, rotulo = "Baixar declaração (PDF)", nome }: { href: string; className: string; rotulo?: string; /** Para o leitor de tela, quando há vários botões iguais */ nome?: string }) {
  const { baixar, gerando, avisos } = useBaixar();
  return (
    <>
      <button type="button" onClick={() => baixar(href)} disabled={gerando} aria-label={nome} className={className}>{gerando ? "Preparando…" : rotulo}</button>
      {avisos}
    </>
  );
}

/** Período das faltas justificadas. "aprendiz" só quando é a equipe que baixa. */
export function FormFaltas({ hoje, aprendiz }: { hoje: string; aprendiz?: string }) {
  const { baixar, gerando, avisos } = useBaixar();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      baixar(`/api/declaracao?${new URLSearchParams({ tipo: "faltas", de: String(f.get("de")), ate: String(f.get("ate")), ...(aprendiz ? { aprendiz } : {}) })}`);
    }}>
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="faltas-de" className="rotulo">De</label><input id="faltas-de" name="de" type="date" required defaultValue={`${hoje.slice(0, 4)}-01-01`} className="campo px-3" /></div>
        <div><label htmlFor="faltas-ate" className="rotulo">Até</label><input id="faltas-ate" name="ate" type="date" required defaultValue={hoje} className="campo px-3" /></div>
      </div>
      <button disabled={gerando} className={`mt-4 ${aprendiz ? "botao-secundario" : "botao-primario w-full"}`}>{gerando ? "Preparando…" : "Baixar faltas justificadas (PDF)"}</button>
      {avisos}
    </form>
  );
}

export function FormComparecimento({ hoje, aprendiz }: { hoje: string; aprendiz: string }) {
  const { baixar, gerando, avisos } = useBaixar();
  const [atividade, setAtividade] = useState<string>(ATIVIDADES[0]);
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
      baixar("/api/declaracao", { aprendiz, dia: f.dia, inicio: f.inicio, fim: f.fim, atividade: f.outra ?? f.atividade });
    }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label htmlFor="comp-dia" className="rotulo">Dia</label><input id="comp-dia" name="dia" type="date" required max={hoje} defaultValue={hoje} className="campo px-3" /></div>
        <div><label htmlFor="comp-inicio" className="rotulo">Chegou às</label><input id="comp-inicio" name="inicio" type="time" required className="campo px-3" /></div>
        <div><label htmlFor="comp-fim" className="rotulo">Saiu às</label><input id="comp-fim" name="fim" type="time" required className="campo px-3" /></div>
        <div>
          <label htmlFor="comp-atividade" className="rotulo">Atividade</label>
          <select id="comp-atividade" name="atividade" value={atividade} onChange={(e) => setAtividade(e.target.value)} className="campo px-3">
            {ATIVIDADES.map((a) => <option key={a}>{a}</option>)}
            <option value="outra">Outra</option>
          </select>
        </div>
        {atividade === "outra" && (
          <div className="sm:col-span-2"><label htmlFor="comp-outra" className="rotulo">Qual atividade?</label><input id="comp-outra" name="outra" required minLength={3} maxLength={80} className="campo" /></div>
        )}
      </div>
      <p className="ajuda">O que for escrito aqui sai na folha e aparece para quem conferir o código. Não escreva motivo de saúde.</p>
      <button disabled={gerando} className="botao-secundario mt-3">{gerando ? "Preparando…" : "Baixar comparecimento (PDF)"}</button>
      {avisos}
    </form>
  );
}
