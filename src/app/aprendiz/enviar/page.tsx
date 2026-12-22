import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { query } from "@/lib/db";
import { exigirAprendiz } from "@/lib/sessao";
import { hojeEmPortoAlegre } from "@/lib/regras";
import { FormEnvio, type Correcao } from "./FormEnvio";

export const metadata: Metadata = { title: "Enviar documento" };

export default async function Enviar({ searchParams }: { searchParams: Promise<{ corrigir?: string }> }) {
  const a = await exigirAprendiz();
  const { corrigir } = await searchParams;
  const tipos = await query<{ id: string; nome: string; exige_descricao: boolean }>(
    "select id, nome, exige_descricao from tipos_documento where ativo order by ordem",
  );
  let correcao: Correcao | null = null;
  if (corrigir && /^[0-9a-f-]{36}$/.test(corrigir)) {
    const [e] = await query<Omit<Correcao, "enviado_em"> & { criado_em: Date }>(
      `select id, protocolo, tipo_id, descricao_outros, data_inicio, data_fim, observacao, motivo_status, criado_em
         from envios where id = $1 and aprendiz_id = $2 and status = 'correcao' and expurgado_em is null`,
      [corrigir, a.id],
    );
    // Já foi corrigido (ou não é dele): a lista mostra a situação. O formulário em branco criaria um envio repetido.
    if (!e) redirect("/aprendiz");
    const { criado_em, ...resto } = e;
    correcao = { ...resto, enviado_em: hojeEmPortoAlegre(criado_em) };
  }

  return (
    <main>
      <Link href="/aprendiz" className="text-sm text-suave underline underline-offset-2">Voltar para meus envios</Link>
      <h1 className="mt-3 text-3xl font-extrabold">{correcao ? `Corrigir ${correcao.protocolo}` : "Enviar documento"}</h1>
      {correcao && (
        <p className="mt-3 rounded-xl bg-aviso-fundo px-4 py-3 text-aviso">
          <strong>O que a secretaria pediu:</strong> {correcao.motivo_status}
        </p>
      )}
      <FormEnvio tipos={tipos} hoje={hojeEmPortoAlegre()} correcao={correcao} />
    </main>
  );
}
