import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Logo } from "@/components/Logo";
import { exigirAprendiz } from "@/lib/sessao";

export default async function LayoutAprendiz({ children }: { children: React.ReactNode }) {
  const a = await exigirAprendiz();
  return (
    <div className="mx-auto max-w-xl px-5 pb-12">
      <header className="flex items-center justify-between gap-4 py-5">
        <Link href="/aprendiz" aria-label="Meus envios"><Logo largura={88} /></Link>
        <div className="flex items-center gap-3">
        <Aparencia curto className="min-h-11 w-11" />
        <div className="text-right text-sm">
          <p className="font-bold text-marinho">{a.nome.split(" ")[0]}</p>
          <form action="/sair" method="post">
            <button className="text-suave underline underline-offset-2 hover:text-marinho">Sair</button>
          </form>
        </div>
        </div>
      </header>
      {children}
    </div>
  );
}
