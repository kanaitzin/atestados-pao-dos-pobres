import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/sessao";
import { expurgoAutomatico, mesesDeRetencao, previaExpurgo } from "@/lib/retencao";
import { formatarData } from "@/lib/regras";
import { Aviso } from "../Aviso";
import { FormExpurgo } from "./FormExpurgo";

export const metadata: Metadata = { title: "Retenção" };

export default async function Retencao({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await exigirAdmin();
  const { ok } = await searchParams;
  const meses = mesesDeRetencao();
  if (!meses) {
    return (
      <section className="mx-auto max-w-2xl space-y-3">
        <h2 className="text-2xl font-bold">Retenção dos atestados</h2>
        <p>
          A retenção ainda <strong>não está ligada</strong>: nenhum arquivo é apagado automaticamente.
        </p>
        <p className="text-suave">
          Atestados são dados de saúde. A LGPD pede que fiquem guardados só pelo tempo necessário.
          Depois de decidir o prazo com a coordenação e o encarregado de dados (DPO), configure no Vercel:
        </p>
        <pre className="rounded-xl bg-superficie p-4 text-sm ring-1 ring-linha">RETENCAO_MESES=24{"\n"}RETENCAO_AUTOMATICA=true   # opcional: apaga sozinho todo dia</pre>
        <p className="text-sm text-suave">
          O prazo conta a partir do último dia do afastamento. Envios que ainda aguardam triagem nunca são apagados.
        </p>
      </section>
    );
  }
  const p = await previaExpurgo(meses);
  return (
    <section className="mx-auto max-w-2xl">
      <Aviso ok={ok} />
      <h2 className="text-2xl font-bold">Retenção dos atestados</h2>
      <p className="mt-2">
        Prazo configurado: <strong>{meses} {meses === 1 ? "mês" : "meses"}</strong> depois do fim do afastamento.{" "}
        {expurgoAutomatico() ? "O expurgo roda sozinho todo dia." : "O expurgo só roda quando alguém clica abaixo."}
      </p>
      <dl className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          ["Envios", p.envios.toLocaleString("pt-BR")],
          ["Arquivos", p.arquivos.toLocaleString("pt-BR")],
          ["Espaço", `${p.megabytes.toLocaleString("pt-BR")} MB`],
        ].map(([r, v]) => (
          <div key={r} className="cartao p-4">
            <dt className="text-sm text-suave">{r}</dt><dd className="text-2xl font-extrabold text-marinho tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-suave">
        Afastamentos que terminaram antes de {formatarData(p.corte)}
        {p.maisAntigo ? ` (o mais antigo terminou em ${formatarData(p.maisAntigo)})` : ""}.
      </p>
      <div className="mt-6 cartao p-5">
        <h3 className="text-lg font-bold">O que o expurgo faz</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Apaga os arquivos (fotos e PDFs) do armazenamento.</li>
          <li>Apaga observações do aprendiz e motivos de correção ou recusa, que podem citar o conteúdo do atestado.</li>
          <li>Apaga o texto dos pedidos à secretaria já concluídos no mesmo prazo.</li>
          <li>Mantém o protocolo, o aprendiz, a turma, o tipo, as datas, a situação e quem decidiu: o suficiente para justificar a falta.</li>
          <li>Registra na auditoria quem fez, quando e quantos envios.</li>
        </ul>
        {p.envios > 0 ? <FormExpurgo envios={p.envios} /> : <p className="mt-4 font-bold text-ok">Nada para expurgar agora.</p>}
      </div>
    </section>
  );
}
