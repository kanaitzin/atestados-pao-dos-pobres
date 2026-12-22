import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Coracao, Logo } from "@/components/Logo";
import { exigirAprendiz } from "@/lib/sessao";

export default async function LayoutAprendiz({ children }: { children: React.ReactNode }) {
  const a = await exigirAprendiz();
  return (
    <>
      <header className="cor-forte relative overflow-hidden rounded-b-[2rem] shadow-folha">
        <Coracao className="-bottom-16 left-1/3 w-56 opacity-10" />
        <div className="relative mx-auto flex max-w-xl items-center justify-between gap-4 px-5 py-5">
          <Link href="/aprendiz" aria-label="Meus envios" className="rounded-lg focus-visible:outline-lat"><Logo largura={92} /></Link>
          <div className="flex items-center gap-3">
            <Aparencia curto noForte className="min-h-11 w-11" />
            <div className="text-right text-sm">
              <p className="font-bold">{a.nome.split(" ")[0]}</p>
              <form action="/sair" method="post">
                <button className="underline underline-offset-2 focus-visible:outline-lat">Sair</button>
              </form>
            </div>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-5 pb-12 pt-7">{children}</div>
    </>
  );
}
