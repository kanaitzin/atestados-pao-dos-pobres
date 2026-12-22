"use client";
import { useAcao } from "@/components/useAcao";
import { useState } from "react";
import { DIAS_SEMANA } from "@/lib/declaracao";
import { salvarTurma } from "../../actions";

export type ValoresTurma = { id: string; curso_id: string; empresa_id: string | null; turno: string; ciclo: string; nome: string; ativa: boolean; dias: string | null; hora_inicio: string | null; hora_fim: string | null };

export function FormTurma({ valores: v, cursos, empresas, ano }: {
  valores: ValoresTurma | null; cursos: { id: string; nome: string; sigla: string }[]; empresas: { id: string; nome: string }[]; ano: number;
}) {
  const [estado, aoEnviar, salvando] = useAcao(salvarTurma, {});
  const [sel, setSel] = useState({ curso: v?.curso_id ?? "", empresa: v?.empresa_id ?? "", turno: v?.turno ?? "manha" });
  const [nome, setNome] = useState(v?.nome ?? "");
  const [nomeEditado, setNomeEditado] = useState(!!v);
  // Sugere o nome no padrão das turmas: "Assistente Administrativo · manhã".
  // Quando o curso tem mais de uma turma no turno (ex.: "Suporte TI 2 · tarde"), é só ajustar o nome.
  const sugestao = (s: typeof sel) => {
    const c = cursos.find((x) => x.id === s.curso)?.nome ?? "";
    const e = empresas.find((x) => x.id === s.empresa)?.nome ?? "";
    return [c, e].filter(Boolean).join(" ") + ` · ${s.turno === "manha" ? "manhã" : "tarde"}`;
  };
  const mudar = (k: keyof typeof sel, val: string) => {
    const s = { ...sel, [k]: val };
    setSel(s);
    if (!nomeEditado) setNome(sugestao(s));
  };
  return (
    <form onSubmit={aoEnviar} className="mt-6 grid gap-4 cartao p-5 sm:grid-cols-2">
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <div>
        <label htmlFor="curso_id" className="rotulo">Curso</label>
        <select id="curso_id" name="curso_id" required value={sel.curso} onChange={(e) => mudar("curso", e.target.value)} className="campo">
          <option value="">Escolha</option>
          {cursos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="empresa_id" className="rotulo">Empresa da turma</label>
        <select id="empresa_id" name="empresa_id" value={sel.empresa} onChange={(e) => mudar("empresa", e.target.value)} className="campo">
          <option value="">Várias empresas</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="turno" className="rotulo">Turno</label>
        <select id="turno" name="turno" value={sel.turno} onChange={(e) => mudar("turno", e.target.value)} className="campo">
          <option value="manha">Manhã</option><option value="tarde">Tarde</option>
        </select>
      </div>
      <div>
        <label htmlFor="ciclo" className="rotulo">Ciclo</label>
        <input id="ciclo" name="ciclo" required defaultValue={v?.ciclo ?? String(ano)} placeholder="2026" className="campo" />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="rotulo">Dias de aula</legend>
        <div className="flex flex-wrap gap-2">
          {DIAS_SEMANA.map(([n, dia]) => (
            <label key={n} className="chip cursor-pointer first-letter:uppercase has-checked:border-azul has-checked:bg-azul-claro">
              <input type="checkbox" name="dias" value={n} defaultChecked={v?.dias?.split(",").includes(n)} className="size-4 accent-azul" /> {dia}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="hora_inicio" className="rotulo">Começa às</label>
        <input id="hora_inicio" name="hora_inicio" type="time" defaultValue={v?.hora_inicio ?? ""} className="campo" />
      </div>
      <div>
        <label htmlFor="hora_fim" className="rotulo">Termina às</label>
        <input id="hora_fim" name="hora_fim" type="time" defaultValue={v?.hora_fim ?? ""} className="campo" />
      </div>
      <p className="ajuda -mt-3 sm:col-span-2">Os dias e o horário saem na declaração de matrícula. Sem eles, o aprendiz não consegue baixar.</p>
      <div className="sm:col-span-2">
        <label htmlFor="nome" className="rotulo">Nome que aparece nas listas</label>
        <input id="nome" name="nome" required value={nome} onChange={(e) => { setNome(e.target.value); setNomeEditado(true); }} className="campo" />
        <p className="ajuda">Esse nome também é usado para casar a coluna “Turma” na importação de planilha.</p>
      </div>
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="ativa" defaultChecked={v?.ativa ?? true} className="size-5 accent-azul" /> Turma em andamento
      </label>
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro sm:col-span-2">{estado.erro}</p>}
      <div className="sm:col-span-2"><button disabled={salvando} className="botao-primario">{salvando ? "Salvando…" : "Salvar turma"}</button></div>
    </form>
  );
}
