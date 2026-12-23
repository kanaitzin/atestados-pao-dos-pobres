"use client";
import Link from "next/link";
import { useState } from "react";
import { useAcao } from "@/components/useAcao";
import { plural } from "@/lib/regras";
import { mudarTurmaEmGrupo } from "../../actions";

export type AprendizDaTurma = { id: string; nome: string; ativo: boolean; /** Documentos por conferir ou corrigir */ esperando: number };

/** Com "turmas", a lista é a dos ativos: muda de turma ou desativa. Sem, é a dos inativos: só reativa. */
export function GrupoAprendizes({ turma, aprendizes, turmas }: { turma: string; aprendizes: AprendizDaTurma[]; turmas?: { id: string; nome: string }[] }) {
  const [estado, aoEnviar, enviando] = useAcao<{ erro?: string }>(mudarTurmaEmGrupo, {});
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [destino, setDestino] = useState("");
  const [confirmar, setConfirmar] = useState<"mover" | "desativar" | null>(null);
  const escolhidos = aprendizes.filter((a) => marcados.has(a.id));
  const n = escolhidos.length;
  const quantos = plural(n, "aprendiz", "aprendizes");
  const esperando = escolhidos.reduce((s, a) => s + a.esperando, 0);
  const alternar = (id: string) => setMarcados((m) => { const novo = new Set(m); if (!novo.delete(id)) novo.add(id); return novo; });
  return (
    <form onSubmit={aoEnviar} aria-busy={enviando} className="mt-3"
      // Enter numa caixa de marcar enviaria o formulário sem querer
      onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
      <input type="hidden" name="turma" value={turma} />
      <label className="flex min-h-11 items-center gap-3 border-b border-linha font-bold text-marinho">
        <input type="checkbox" checked={n === aprendizes.length} onChange={() => setMarcados(n === aprendizes.length ? new Set() : new Set(aprendizes.map((a) => a.id)))} className="size-5 accent-azul" />
        Marcar todos ({aprendizes.length})
      </label>
      <ul className="max-h-96 divide-y divide-linha/70 overflow-y-auto">
        {aprendizes.map((a) => (
          <li key={a.id} className="flex min-h-11 items-center gap-3">
            <label className="flex min-w-0 flex-1 items-center gap-3 py-2">
              <input type="checkbox" name="aprendiz" value={a.id} checked={marcados.has(a.id)} onChange={() => alternar(a.id)} className="size-5 shrink-0 accent-azul" />
              <span className="min-w-0 break-words">{a.nome}</span>
            </label>
            <Link href={`/equipe/cadastros/aprendizes/${a.id}`} aria-label={`Abrir a ficha de ${a.nome}`} className="shrink-0 px-2 py-2 text-sm text-suave underline underline-offset-2">Ficha</Link>
          </li>
        ))}
      </ul>
      {turmas ? (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-60">
            <label htmlFor="destino" className="rotulo">Nova turma</label>
            <select id="destino" name="destino" value={destino} onChange={(e) => { setDestino(e.target.value); setConfirmar(null); }} className="campo">
              <option value="">Escolha</option>
              {turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <button type="button" disabled={!n || !destino || enviando} onClick={() => setConfirmar("mover")} className="botao-secundario">Mudar de turma</button>
          <button type="button" disabled={!n || enviando} onClick={() => setConfirmar("desativar")} className="botao-perigo">Desativar</button>
        </div>
      ) : (
        <button name="acao" value="reativar" disabled={!n || enviando} className="mt-4 botao-secundario">{enviando ? "Reativando…" : "Reativar"}</button>
      )}
      {!n && <p className="ajuda">Marque os aprendizes para usar {turmas ? "os botões" : "o botão"}.</p>}
      {confirmar && n > 0 && (
        <div role="alert" className="mt-4 rounded-xl bg-aviso-fundo px-4 py-3 text-aviso">
          <p className="font-bold">{confirmar === "mover" ? `Mudar ${quantos} para ${turmas?.find((t) => t.id === destino)?.nome}?` : `Desativar ${quantos}?`}</p>
          <p>
            {confirmar === "mover"
              ? "Os documentos já enviados continuam com a turma da época. Se a nova turma é de uma empresa só, a empresa muda junto."
              : `Quem é desativado não entra mais no site. Nada é apagado, e dá para reativar.${esperando ? ` Atenção: ${esperando === 1 ? "1 documento ainda espera" : `${esperando} documentos ainda esperam`} conferência ou correção.` : ""}`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button name="acao" value={confirmar} disabled={enviando} className="botao-secundario min-h-11 px-4">{enviando ? "Salvando…" : confirmar === "mover" ? "Sim, mudar" : "Sim, desativar"}</button>
            <button type="button" disabled={enviando} onClick={() => setConfirmar(null)} className="botao-secundario min-h-11 px-4">Cancelar</button>
          </div>
        </div>
      )}
      {estado.erro && !enviando && <p role="alert" className="mt-3 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{estado.erro}</p>}
    </form>
  );
}
