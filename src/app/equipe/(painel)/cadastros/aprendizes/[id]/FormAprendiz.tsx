"use client";
import { useAcao } from "@/components/useAcao";
import { useState } from "react";
import { salvarAprendizAction } from "../../actions";

export type ValoresAprendiz = {
  id: string; nome_completo: string; nome_social: string | null; cpf: string; data_nascimento: string;
  email: string | null; telefone: string | null; ativo: boolean; turma_id: string | null; empresa_id: string | null;
};

export function FormAprendiz({ valores: v, turmas, empresas }: {
  valores: ValoresAprendiz | null; turmas: { id: string; nome: string; empresa_id: string | null }[]; empresas: { id: string; nome: string }[];
}) {
  const [estado, aoEnviar, salvando] = useAcao(salvarAprendizAction, {});
  const [empresa, setEmpresa] = useState(v?.empresa_id ?? "");
  const campo = (nome: keyof ValoresAprendiz, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={nome} className="rotulo">{rotulo}</label>
      <input id={nome} name={nome} defaultValue={(v?.[nome] as string) ?? ""} className="campo" {...extra} />
    </div>
  );
  return (
    <form onSubmit={aoEnviar} className="mt-6 grid gap-4 rounded-2xl border border-linha bg-white p-5 sm:grid-cols-2">
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <div className="sm:col-span-2">{campo("nome_completo", "Nome completo", { required: true, autoComplete: "off" })}</div>
      {campo("nome_social", "Nome social (opcional)")}
      {campo("cpf", "CPF", { required: true, inputMode: "numeric" })}
      {campo("data_nascimento", "Data de nascimento", { type: "date", required: true })}
      {campo("email", "E-mail (para avisos)", { type: "email" })}
      {campo("telefone", "Telefone (opcional)", { inputMode: "tel" })}
      <div>
        <label htmlFor="turma_id" className="rotulo">Turma</label>
        <select id="turma_id" name="turma_id" defaultValue={v?.turma_id ?? ""} className="campo"
          onChange={(e) => { const t = turmas.find((x) => x.id === e.target.value); if (t?.empresa_id) setEmpresa(t.empresa_id); }}>
          <option value="">Sem turma</option>
          {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="empresa_id" className="rotulo">Empresa</label>
        <select id="empresa_id" name="empresa_id" value={empresa} onChange={(e) => setEmpresa(e.target.value)} className="campo">
          <option value="">Sem empresa</option>
          {empresas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 sm:col-span-2">
        <input type="checkbox" name="ativo" defaultChecked={v?.ativo ?? true} className="size-5 accent-azul" />
        Ativo (pode entrar e enviar documentos)
      </label>
      <p className="text-sm text-suave sm:col-span-2">Trocar a turma ou a empresa guarda a anterior no histórico. Os documentos já enviados continuam com a turma da época.</p>
      {estado.erro && <p role="alert" className="rounded-xl bg-erro-fundo px-4 py-3 text-erro sm:col-span-2">{estado.erro}</p>}
      <div className="sm:col-span-2"><button disabled={salvando} className="botao-primario">{salvando ? "Salvando…" : "Salvar aprendiz"}</button></div>
    </form>
  );
}
