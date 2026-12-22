import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";

function Seta() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5 transition-transform group-hover:translate-x-1">
      <path fill="currentColor" d="M11.3 4.3a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 0 1-1.4-1.4l3.3-3.3H3a1 1 0 1 1 0-2h11.6l-3.3-3.3a1 1 0 0 1 0-1.4z" />
    </svg>
  );
}

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col px-6 pb-10 pt-10 sm:pt-12">
      <Aparencia curto="celular" noForte className="absolute right-4 top-[calc(var(--faixa,0px)+.875rem)] z-20" />
      <Capa className="h-[33rem] sm:h-[27rem]" />
      <header className="flex flex-col items-center text-center na-cor-forte">
        <Logo largura={150} />
        <p className="mt-6 text-sm font-bold uppercase tracking-widest">Programa Jovem Aprendiz</p>
        <h1 className="mt-3 text-4xl font-extrabold text-lat sm:text-5xl">Atestados e documentos</h1>
        <p className="mt-4 max-w-xl text-lg text-lat-suave">
          O aprendiz envia pelo celular e a secretaria recebe, confere e arquiva. Sem papel e sem passar de mão em mão.
        </p>
      </header>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[
          { href: "/entrar", quem: "Sou aprendiz", titulo: "Entrar como aluno", texto: "Enviar atestado, declaração ou documento e acompanhar os meus envios.", acao: "Entrar com CPF e nascimento", botao: "botao-primario" },
          { href: "/equipe/entrar", quem: "Sou da equipe", titulo: "Entrar como colaborador", texto: "Secretaria e coordenação: triagem, envio às empresas e cadastros.", acao: "Entrar com e-mail da Fundação", botao: "botao-secundario" },
        ].map((c) => (
          <Link key={c.href} href={c.href} className="group flex flex-col rounded-3xl border border-linha bg-superficie p-6 shadow-folha transition hover:-translate-y-0.5 hover:border-azul sm:p-8">
            <span className="text-sm font-bold uppercase tracking-widest text-azul">{c.quem}</span>
            <span className="mt-2 font-titulo text-2xl font-extrabold text-marinho">{c.titulo}</span>
            <span className="mt-2 mb-6 text-suave">{c.texto}</span>
            <span className={`${c.botao} mt-auto w-full`}>{c.acao} <Seta /></span>
          </Link>
        ))}
      </div>

      <section aria-labelledby="como-enviar" className="mt-14">
        <h2 id="como-enviar" className="text-center text-2xl font-extrabold">Como o aprendiz envia</h2>
        <div className="mx-auto mt-5 max-w-2xl rounded-2xl border border-azul/30 bg-azul-claro px-5 py-4 text-center">
          <p className="font-bold text-marinho">Prazo: até 48 horas depois da data do atestado.</p>
          <p className="text-suave">Mandou fora do prazo? Envie mesmo assim. A secretaria vai analisar.</p>
        </div>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            ["Entre com seu CPF e data de nascimento", "Não precisa criar senha."],
            ["Escolha o tipo e as datas", "Atestado médico, declaração, escolar e outros."],
            ["Tire uma foto ou anexe o PDF", "Dá para mandar frente e verso. Você recebe um comprovante na hora."],
          ].map(([titulo, texto], i) => (
            <li key={titulo} className="flex items-start gap-4 rounded-2xl border border-linha bg-superficie p-5 sm:flex-col sm:items-center sm:gap-0 sm:text-center">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-principal font-titulo text-lg font-bold text-sobre">
                {i + 1}
              </span>
              <div className="sm:mt-3">
                <p className="font-bold text-marinho">{titulo}</p>
                <p className="mt-1 text-sm text-suave">{texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-auto pt-12 text-center text-sm text-suave">
        Fundação Pão dos Pobres · Porto Alegre. Os documentos vão direto para a secretaria do programa Jovem Aprendiz.{" "}
        <Link href="/privacidade" className="underline underline-offset-2 hover:text-marinho">Como cuidamos dos seus dados</Link>
      </footer>
    </main>
  );
}
