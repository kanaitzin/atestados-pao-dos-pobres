"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  ["aprendizes", "Aprendizes"], ["turmas", "Turmas"], ["empresas", "Empresas"],
  ["cursos", "Cursos"], ["tipos", "Tipos de documento"], ["importar", "Importar planilha"],
] as const;

export function AbasCadastro() {
  const caminho = usePathname();
  return (
    <nav aria-label="Cadastros" className="mt-5 flex gap-1 overflow-x-auto border-b border-linha">
      {ABAS.map(([seg, rotulo]) => {
        const ativo = caminho.startsWith(`/equipe/cadastros/${seg}`);
        return (
          <Link key={seg} href={`/equipe/cadastros/${seg}`} aria-current={ativo ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-3 px-3 py-2.5 font-bold ${ativo ? "border-azul text-marinho" : "border-transparent text-suave hover:text-marinho"}`}>
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
