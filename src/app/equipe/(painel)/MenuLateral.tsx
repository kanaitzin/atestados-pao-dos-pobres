"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { ETAPAS } from "@/lib/regras";
import { ADMINISTRACAO, CADASTROS } from "./secoes";

/** Ícones em traço (24 × 24), só decorativos: o texto do item sempre aparece. */
const ICONES: Record<string, string> = {
  triagem: "M4 13h4l2 3h4l2-3h4M4 13l3-8h10l3 8v6H4z",
  retirada: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6",
  arquivo: "M21 3 3 10l7 3 3 7zM21 3 10 13",
  aprendiz: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  relatorio: "M4 20h16M7 16v-5M12 16V5M17 16V9",
  aprendizes: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  turmas: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a6 6 0 0 1 3 6",
  empresas: "M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3",
  cursos: "M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14",
  tipos: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  importar: "M12 15V4m0 0 4 4m-4-4L8 8M5 15v5h14v-5",
  equipe: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  auditoria: "M9 5h11M9 12h11M9 19h11M4 5h1M4 12h1M4 19h1",
  retencao: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  divulgacao: "M4 10v4h3l8 5V5l-8 5zM19 9v6",
  menu: "M4 6h16M4 12h16M4 18h16",
  fechar: "M6 6l12 12M18 6 6 18",
};

function Icone({ nome }: { nome: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONES[nome]} />
    </svg>
  );
}

/** Rodinha no item clicado enquanto a tela nova não chega. Só aparece se demorar um pouco. */
function Abrindo() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="size-4 animate-[girar_.8s_linear_infinite,aparecer_.2s_.15s_both] rounded-full border-2 border-current border-t-transparent" /> : null;
}

const cadastro = (s: { seg: string; rotulo: string }) => ({ chave: s.seg, rotulo: s.rotulo, href: `/equipe/cadastros/${s.seg}` });

/** Na ordem das etapas: chega na Triagem, é aceito, vai para a empresa. "Enviados" é curto para caber ao lado do número. */
const ATESTADOS = [
  { chave: "triagem", rotulo: ETAPAS.triagem, href: "/equipe/triagem" },
  { chave: "retirada", rotulo: ETAPAS.retirada, href: "/equipe/retirada" },
  { chave: "arquivo", rotulo: "Enviados", href: "/equipe/arquivo" },
  { chave: "aprendiz", rotulo: ETAPAS.aprendiz, href: "/equipe/aprendiz" },
  { chave: "relatorio", rotulo: "Relatório mensal", href: "/equipe/relatorio" },
];

/**
 * Menu sempre na lateral esquerda. A partir de 768 px fica fixo ao lado do conteúdo;
 * no celular abre por cima, também pela esquerda, com o botão Menu.
 */
export function MenuLateral({ contagens, nome, admin }: { contagens: Record<string, number>; nome: string; admin: boolean }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);

  const fechar = () => { setAberto(false); botaoAbrir.current?.focus(); };

  useEffect(() => {
    if (!aberto) return;
    botaoFechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setAberto(false); botaoAbrir.current?.focus(); }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);

  const grupos = [
    { titulo: "Atestados", itens: ATESTADOS },
    { titulo: "Cadastros", itens: CADASTROS.map(cadastro) },
    { titulo: "Comunicação", itens: [{ chave: "divulgacao", rotulo: "Divulgação", href: "/equipe/divulgacao" }] },
    // Por último: é o menos usado, então é o que fica para baixo quando a tela é baixa.
    ...(admin ? [{ titulo: "Administração", itens: ADMINISTRACAO.map(cadastro) }] : []),
  ];

  return (
    <>
      <header className="sticky top-[var(--faixa,0px)] z-30 flex items-center justify-between gap-3 border-b border-linha bg-white px-4 py-2 md:hidden print:hidden">
        <button ref={botaoAbrir} type="button" aria-expanded={aberto} aria-controls="menu-lateral" onClick={() => setAberto(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-bold text-marinho hover:bg-azul-claro">
          <Icone nome="menu" /> Menu
        </button>
        <Logo largura={72} />
      </header>

      {aberto && <div aria-hidden onClick={fechar} className="fixed inset-0 z-40 bg-marinho/50 md:hidden" />}

      <aside id="menu-lateral" aria-label="Menu da secretaria"
        className={`${aberto ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-72 flex-col bg-marinho text-white md:sticky md:top-[var(--faixa,0px)] md:bottom-auto md:z-auto md:flex md:h-[calc(100dvh-var(--faixa,0px))] md:w-auto print:hidden`}>
        <div className="flex items-center justify-between gap-3 border-b border-linha bg-white px-5 py-4 baixa:py-3">
          <div>
            <Logo largura={96} />
            <p className="mt-2 text-sm text-suave baixa:hidden">Atestados · Jovem Aprendiz</p>
          </div>
          <button ref={botaoFechar} type="button" aria-label="Fechar menu" onClick={fechar}
            className="grid size-11 place-items-center self-start rounded-lg text-marinho hover:bg-azul-claro md:hidden">
            <Icone nome="fechar" />
          </button>
        </div>

        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-4 baixa:pb-2">
          {grupos.map((g) => (
            <div key={g.titulo}>
              <p className="px-3 pb-1 pt-5 text-sm text-white/70 baixa:pt-3">{g.titulo}</p>
              <ul className="space-y-0.5">
                {g.itens.map((i) => {
                  const ativo = caminho === i.href || caminho.startsWith(`${i.href}/`);
                  const n = g.itens === ATESTADOS ? contagens[i.chave] : undefined;
                  return (
                    <li key={i.href}>
                      <Link href={i.href} aria-current={ativo ? "page" : undefined} onClick={() => setAberto(false)}
                        className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 baixa:min-h-9 baixa:py-1.5 focus-visible:outline-white ${ativo ? "bg-white font-bold text-marinho" : "text-white/90 hover:bg-white/10 hover:text-white"}`}>
                        <Icone nome={i.chave} />
                        <span className="flex-1">{i.rotulo}</span>
                        <Abrindo />
                        {n !== undefined && (
                          <span className={`rounded-full px-2 text-sm font-bold tabular-nums ${ativo ? "bg-azul-claro text-marinho" : i.chave === "triagem" && n ? "bg-white text-marinho" : "bg-white/15 text-white"}`}>{n}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex items-center justify-between gap-3 border-t border-white/15 px-5 py-3 text-sm">
          <p className="min-w-0 truncate font-bold" title={nome}>{nome}</p>
          <form action="/sair?quem=equipe" method="post">
            <button className="min-h-11 rounded-lg px-3 text-white/90 underline underline-offset-2 hover:text-white focus-visible:outline-white">Sair</button>
          </form>
        </div>
      </aside>
    </>
  );
}
