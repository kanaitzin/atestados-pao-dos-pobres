"use client";
import { usePathname } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { ADMINISTRACAO, CADASTROS } from "../secoes";

export function TituloCadastro() {
  const seg = usePathname().split("/")[3];
  const cadastro = CADASTROS.find((s) => s.seg === seg);
  const secao = cadastro ?? ADMINISTRACAO.find((s) => s.seg === seg);
  return (
    <Cabecalho sobre={cadastro || !secao ? "Cadastros" : "Administração"} titulo={secao?.rotulo ?? "Cadastros"} descricao={secao?.descricao} />
  );
}
