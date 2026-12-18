"use client";
import { usePathname } from "next/navigation";
import { ADMINISTRACAO, CADASTROS } from "../secoes";

export function TituloCadastro() {
  const seg = usePathname().split("/")[3];
  const cadastro = CADASTROS.find((s) => s.seg === seg);
  const secao = cadastro ?? ADMINISTRACAO.find((s) => s.seg === seg);
  return (
    <header className="border-b border-linha pb-5">
      <p className="text-sm font-bold text-azul">{cadastro || !secao ? "Cadastros" : "Administração"}</p>
      <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{secao?.rotulo ?? "Cadastros"}</h1>
      {secao && <p className="mt-1 text-suave">{secao.descricao}</p>}
    </header>
  );
}
