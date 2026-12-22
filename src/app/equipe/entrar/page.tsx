import type { Metadata } from "next";
import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";
import { DEMO, mostrarDemo } from "@/lib/demo";
import { googleConfigurado, soGoogle } from "@/lib/google";
import { FormEquipe } from "./FormEquipe";

export const metadata: Metadata = { title: "Entrar como colaborador" };

const ERROS: Record<string, string> = {
  "nao-cadastrado": "Essa conta Google não está na equipe. Peça para uma administradora adicionar seu e-mail.",
  dominio: "Use a sua conta Google institucional da Fundação.",
  email: "O Google não confirmou esse e-mail. Tente com a conta institucional.",
  cancelado: "O login com Google foi cancelado.",
  estado: "O login demorou demais ou foi aberto em outra aba. Tente de novo.",
  token: "Não foi possível falar com o Google agora. Tente de novo em alguns minutos.",
  assinatura: "Não foi possível confirmar o login com o Google. Tente de novo.",
  "google-desligado": "O login com Google ainda não está configurado.",
};

export default async function EntrarEquipe({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const google = googleConfigurado();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-12 sm:pt-16">
      <Capa className="h-80 sm:h-[22rem]" />
      <Aparencia curto="celular" noForte className="absolute right-4 top-[calc(var(--faixa,0px)+.875rem)] z-20" />
      <Link href="/" aria-label="Voltar para o início" className="na-cor-forte mx-auto rounded-lg focus-visible:outline-lat"><Logo largura={140} /></Link>
      <div className="mt-8 rounded-2xl border border-linha bg-superficie p-6 sm:p-8 shadow-folha">
        <p className="text-center text-sm font-bold uppercase tracking-widest text-azul">Entrar como colaborador</p>
        <h1 className="mt-2 text-center text-3xl font-extrabold">Secretaria · Jovem Aprendiz</h1>
        <p className="mt-2 text-center text-suave">Triagem de atestados e envio às empresas.</p>

        {erro && ERROS[erro] && <p role="alert" className="mt-6 rounded-xl bg-erro-fundo px-4 py-3 text-erro">{ERROS[erro]}</p>}

        {google && (
          <a href="/api/auth/google" className="botao-secundario mt-8 w-full gap-3">
            <svg aria-hidden viewBox="0 0 48 48" className="size-5">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
            </svg>
            Entrar com Google
          </a>
        )}

        {!soGoogle() && (
          <>
            {google && <p className="mt-8 text-center text-sm text-suave">ou com e-mail e senha</p>}
            <FormEquipe />
          </>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-suave">
        É aprendiz? <Link href="/entrar" className="font-bold text-azul underline underline-offset-2 hover:text-marinho">Entrar como aluno</Link>
      </p>
      <Link href="/" className="mt-2 text-center text-sm text-suave underline underline-offset-2 hover:text-marinho">Voltar para o início</Link>

      {mostrarDemo() && (
        <aside className="mt-6 rounded-xl border border-dashed border-azul/50 bg-azul-claro/60 px-4 py-3 text-sm">
          <p className="font-bold text-marinho">Acesso de demonstração</p>
          <p>Secretaria: {DEMO.equipe.email} · senha {DEMO.equipe.senha}</p>
          <p>Administradora: {DEMO.admin.email} · mesma senha</p>
        </aside>
      )}
    </main>
  );
}
