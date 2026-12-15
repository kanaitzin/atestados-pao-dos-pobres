"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/equipe/triagem", rotulo: "Triagem", chave: "triagem", ajuda: "Novos para conferir" },
  { href: "/equipe/retirada", rotulo: "Para retirar", chave: "retirada", ajuda: "Aceitos, ainda não baixados" },
  { href: "/equipe/arquivo", rotulo: "Arquivo", chave: "arquivo", ajuda: "Já retirados" },
  { href: "/equipe/aprendiz", rotulo: "Com o aprendiz", chave: "aprendiz", ajuda: "Correção ou recusados" },
] as const;

export function NavPainel({ contagens }: { contagens: Record<string, number> }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Etapas" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:block lg:space-y-1 lg:pb-0">
      {ITENS.map((i) => {
        const ativo = caminho.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}
            className={`flex min-w-max items-center justify-between gap-4 rounded-xl px-3 py-2.5 lg:min-w-0 ${ativo ? "bg-marinho text-white" : "text-marinho hover:bg-azul-claro"}`}>
            <span>
              <span className="block font-bold">{i.rotulo}</span>
              <span className={`hidden text-xs lg:block ${ativo ? "text-white/75" : "text-suave"}`}>{i.ajuda}</span>
            </span>
            <span className={`rounded-full px-2 text-sm font-bold tabular-nums ${ativo ? "bg-white/15" : i.chave === "triagem" && contagens.triagem ? "bg-azul text-white" : "bg-azul-claro"}`}>
              {contagens[i.chave]}
            </span>
          </Link>
        );
      })}
      <Link href="/equipe/cadastros/aprendizes" aria-current={caminho.startsWith("/equipe/cadastros") ? "page" : undefined}
        className={`flex min-w-max items-center rounded-xl px-3 py-2.5 lg:mt-4 lg:min-w-0 lg:border-t lg:border-linha lg:pt-4 ${caminho.startsWith("/equipe/cadastros") ? "bg-marinho text-white" : "text-marinho hover:bg-azul-claro"}`}>
        <span>
          <span className="block font-bold">Cadastros</span>
          <span className={`hidden text-xs lg:block ${caminho.startsWith("/equipe/cadastros") ? "text-white/75" : "text-suave"}`}>Aprendizes, turmas, empresas</span>
        </span>
      </Link>
      <Link href="/equipe/divulgacao" aria-current={caminho.startsWith("/equipe/divulgacao") ? "page" : undefined}
        className={`flex min-w-max items-center rounded-xl px-3 py-2.5 lg:min-w-0 ${caminho.startsWith("/equipe/divulgacao") ? "bg-marinho text-white" : "text-marinho hover:bg-azul-claro"}`}>
        <span>
          <span className="block font-bold">Divulgação</span>
          <span className={`hidden text-xs lg:block ${caminho.startsWith("/equipe/divulgacao") ? "text-white/75" : "text-suave"}`}>Cartaz e mensagem</span>
        </span>
      </Link>
    </nav>
  );
}
