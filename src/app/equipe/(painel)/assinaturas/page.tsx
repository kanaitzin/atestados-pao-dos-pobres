import type { Metadata } from "next";
import { Cabecalho } from "@/components/Cabecalho";
import { TITULOS } from "@/lib/declaracao";
import { esperandoAssinatura } from "@/lib/declaracao-servidor";
import { plural } from "@/lib/regras";
import { exigirEquipe } from "@/lib/sessao";
import { FormAssinar } from "./FormAssinar";

export const metadata: Metadata = { title: "Assinaturas" };

export default async function Assinaturas({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigirEquipe();
  const feitas = Number((await searchParams).ok);
  const lista = u.assina_como ? await esperandoAssinatura() : [];
  return (
    <main>
      <Cabecalho titulo="Assinaturas" descricao="Declarações em que pediram a assinatura da coordenação. Depois de assinada, a folha sai com seu nome, a data e a hora." />
      <div className="mx-auto mt-5 max-w-3xl">
        {feitas > 0 && feitas <= 100 && <p role="status" className="rounded-xl bg-ok-fundo px-4 py-3 text-center font-bold text-ok">{plural(feitas, "declaração assinada", "declarações assinadas")}. Quem pediu já pode baixar.</p>}
        {!u.assina_como ? (
          <p className="mt-5 cartao p-8 text-center text-suave">Seu login não assina declarações. A administradora autoriza em Equipe, no campo “Assina declarações como”.</p>
        ) : lista.length === 0 ? (
          <p className="mt-5 cartao p-8 text-center text-suave">Nenhuma declaração esperando assinatura.</p>
        ) : (
          <FormAssinar nome={u.nome} cargo={u.assina_como}
            lista={lista.map((d) => ({ id: d.id, aprendizId: d.aprendiz_id, titulo: TITULOS[d.tipo], nome: d.nome, emitidaEm: d.emitida_em, codigo: d.codigo, resumo: d.resumo }))} />
        )}
      </div>
    </main>
  );
}
