"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Aparencia } from "@/components/Aparencia";
import { Coracao, Logo } from "@/components/Logo";
import { ETAPAS } from "@/lib/regras";
import { ADMINISTRACAO, CADASTROS } from "./secoes";

/** Ícones em traço (24 × 24), só decorativos: o texto do item sempre aparece. */
const ICONES: Record<string, string> = {
  hoje: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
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
  pedidos: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  assinaturas: "M4 20h16M6 16l1-4 9-9 3 3-9 9zM14 5l3 3",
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

/** "Lidiane Teste" vira "LT". Só letras: "Secretaria (demonstração)" vira "S". */
const iniciais = (nome: string) => {
  const p = nome.split(/\s+/).filter((x) => /^\p{L}/u.test(x));
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};

/**
 * Menu sempre na lateral esquerda. A partir de 768 px fica fixo ao lado do conteúdo;
 * no celular abre por cima, também pela esquerda, com o botão Menu.
 */
export function MenuLateral({ contagens, nome, admin, assina }: { contagens: Record<string, number>; nome: string; admin: boolean; assina: boolean }) {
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
    { titulo: "", itens: [{ chave: "hoje", rotulo: "Hoje", href: "/equipe/hoje" }] },
    { titulo: "Atestados", itens: ATESTADOS },
    { titulo: "Comunicação", itens: [{ chave: "pedidos", rotulo: "Pedidos", href: "/equipe/pedidos" }, ...(assina ? [{ chave: "assinaturas", rotulo: "Assinaturas", href: "/equipe/assinaturas" }] : []), { chave: "divulgacao", rotulo: "Divulgação", href: "/equipe/divulgacao" }] },
    { titulo: "Cadastros", itens: CADASTROS.map(cadastro) },
    // Por último: é o menos usado, então é o que fica para baixo quando a tela é baixa.
    ...(admin ? [{ titulo: "Administração", itens: ADMINISTRACAO.map(cadastro) }] : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-3 py-2 cor-forte shadow-folha md:hidden print:hidden">
        <button ref={botaoAbrir} type="button" aria-expanded={aberto} aria-controls="menu-lateral" onClick={() => setAberto(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-bold hover:bg-lat-passar focus-visible:outline-lat">
          <Icone nome="menu" /> Menu
        </button>
        <Logo largura={68} />
        <Aparencia curto noForte className="min-h-11 w-11" />
      </header>

      {aberto && <div aria-hidden onClick={fechar} className="fixed inset-0 z-40 bg-black/50 md:hidden" />}

      <aside id="menu-lateral" aria-label="Menu da secretaria"
        className={`${aberto ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-72 flex-col overflow-hidden cor-forte md:sticky md:top-3 md:bottom-auto md:z-auto md:my-3 md:ml-3 md:flex md:h-[calc(100dvh-1.5rem)] md:w-auto md:rounded-3xl md:shadow-folha print:hidden`}>
        <Coracao className="-bottom-6 -right-16 w-72 opacity-[.07]" />
        <div className="relative flex flex-col items-center px-5 pb-1 pt-6 text-center baixa:pt-4 baixinha:pt-3">
          <Logo largura={128} className="h-auto w-32 baixa:w-24 baixinha:w-20" />
          <span aria-hidden className="mt-3 h-1 w-14 rounded-full baixa:mt-2 [background:var(--faixa-cor)]" />
          <p className="mt-2.5 text-sm text-lat-suave baixa:hidden">Atestados · Jovem Aprendiz</p>
          <button ref={botaoFechar} type="button" aria-label="Fechar menu" onClick={fechar}
            className="absolute right-3 top-3 grid size-11 place-items-center rounded-lg hover:bg-lat-passar focus-visible:outline-lat md:hidden">
            <Icone nome="fechar" />
          </button>
        </div>

        <nav aria-label="Principal" className="relative flex-1 overflow-y-auto px-3 pb-4 baixa:pb-2 baixinha:pb-1">
          {grupos.map((g) => (
            <div key={g.titulo}>
              {g.titulo ? <p className="px-3 pb-1 pt-5 text-sm text-lat-suave baixa:pt-2">{g.titulo}</p> : <div aria-hidden className="pt-4 baixa:pt-2" />}
              <ul className="space-y-0.5">
                {g.itens.map((i, k) => {
                  const ativo = caminho === i.href || caminho.startsWith(`${i.href}/`);
                  const n: number | undefined = contagens[i.chave];
                  return (
                    <li key={i.href} className="relative">
                      {/* Linha que liga as etapas: Triagem, Aceitos, Enviados */}
                      {g.itens === ATESTADOS && k < 2 && <span aria-hidden className="pointer-events-none absolute left-[21px] top-[calc(50%+13px)] z-10 h-[calc(100%-24px)] w-0.5 rounded-full bg-lat/50" />}
                      <Link href={i.href} aria-current={ativo ? "page" : undefined} onClick={() => setAberto(false)}
                        className={`flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 transition-colors baixa:min-h-8 baixa:py-1 baixinha:min-h-7.5 baixinha:py-[3px] focus-visible:outline-lat ${ativo ? "bg-lat-ativo font-bold text-lat-ativo-texto shadow-[0_6px_16px_-10px_rgb(0_0_0/.5)]" : "text-lat hover:bg-lat-passar"}`}>
                        <Icone nome={i.chave} />
                        <span className="flex-1 whitespace-nowrap">{i.rotulo}</span>
                        <Abrindo />
                        {n !== undefined && (
                          <span className={`rounded-full px-2 text-sm font-bold tabular-nums ${["triagem", "pedidos", "assinaturas"].includes(i.chave) && n && !ativo ? "bg-lat-selo text-lat-selo-texto" : ativo ? "ring-1 ring-current" : "bg-lat-passar text-lat"}`}>{n}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="relative flex items-center gap-2.5 border-t border-lat/15 py-2.5 pl-4 pr-2 text-sm">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-lat-passar font-bold">{iniciais(nome)}</span>
          <p className="line-clamp-2 min-w-0 flex-1 break-words font-bold leading-tight" title={nome}>{nome}</p>
          <form action="/sair?quem=equipe" method="post">
            <button className="min-h-11 rounded-lg px-3 text-lat underline underline-offset-2 hover:bg-lat-passar focus-visible:outline-lat">Sair</button>
          </form>
        </div>
      </aside>
    </>
  );
}
