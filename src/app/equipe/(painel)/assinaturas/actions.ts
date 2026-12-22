"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { registrar } from "@/lib/auditoria";
import { transacao } from "@/lib/db";
import { TITULOS, foraDoPdf, type TipoDeclaracao } from "@/lib/declaracao";
import { avisarAssinatura } from "@/lib/email";
import { exigirEquipe } from "@/lib/sessao";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Só a própria pessoa autorizada assina, com o login dela: o nome e o cargo vêm do cadastro, nunca do formulário. */
export async function assinar(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  if (!u.assina_como) return { erro: "Seu login não tem autorização para assinar declarações." };
  const ids = f.getAll("ids").map(String).filter((i) => UUID.test(i)).slice(0, 100);
  if (!ids.length) return { erro: "Marque pelo menos uma declaração." };
  if (f.get("conferi") !== "on") return { erro: "Confirme que você conferiu as declarações marcadas." };
  if (foraDoPdf(u.nome)) return { erro: "Seu nome no cadastro da equipe tem um símbolo que o PDF não imprime. Peça à administradora para corrigir." };
  const feitas = await transacao(async (q) => {
    // A autorização é conferida de novo aqui, no banco, no momento de assinar
    const linhas = await q<{ id: string; tipo: TipoDeclaracao; codigo: string; nome: string; aprendiz_id: string }>(
      `update declaracoes d set assinada_em = now(), assinada_por = u.id, assinante_nome = u.nome, assinante_cargo = u.assina_como
         from usuarios_equipe u
        where u.id = $1 and u.ativo and u.assina_como is not null and d.id = any($2::uuid[])
          and d.assinatura_pedida_em is not null and d.assinada_em is null and d.anulada_em is null
       returning d.id, d.tipo, d.codigo, d.dados->>'nome' as nome, d.aprendiz_id`, [u.id, ids]);
    for (const d of linhas) {
      await registrar({ usuarioId: u.id, entidade: "declaracao", entidadeId: d.id, acao: "assinar", depois: { lista: TITULOS[d.tipo], nome: d.nome, codigo: d.codigo } }, q);
    }
    return linhas;
  });
  if (!feitas.length) return { erro: "Estas declarações já foram assinadas ou anuladas. Atualize a página." };
  after(async () => { for (const id of new Set(feitas.map((d) => d.aprendiz_id))) await avisarAssinatura(id); });
  revalidatePath("/equipe", "layout");
  redirect(`/equipe/assinaturas?ok=${feitas.length}`);
}
