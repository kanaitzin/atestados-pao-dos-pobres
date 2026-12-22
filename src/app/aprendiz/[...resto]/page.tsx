import { notFound } from "next/navigation";
import { exigirAprendiz } from "@/lib/sessao";

/** Endereços que não existem caem no "não encontrada" da área do aprendiz, e não no geral do site. */
export default async function NaoExiste() {
  await exigirAprendiz();
  notFound();
}
