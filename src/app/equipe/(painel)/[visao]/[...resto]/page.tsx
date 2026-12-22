import { notFound } from "next/navigation";
import { exigirEquipe } from "@/lib/sessao";

/** Endereços que não existem caem no "não encontrada" da área da equipe, com o menu, e não no geral do site. */
export default async function NaoExiste() {
  await exigirEquipe();
  notFound();
}
