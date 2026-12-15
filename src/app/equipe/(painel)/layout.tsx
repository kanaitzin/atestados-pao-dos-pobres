import { Logo } from "@/components/Logo";
import { exigirEquipe } from "@/lib/sessao";
import { contagens } from "@/lib/consultas";
import { NavPainel } from "./NavPainel";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const u = await exigirEquipe(); // primeiro a sessão: sem login, nem consulta o banco
  const n = await contagens();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <aside aria-label="Menu da secretaria" className="print:hidden border-b border-linha bg-white lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:block">
          <Logo largura={96} />
          <p className="text-sm text-suave lg:mt-4">Atestados · Jovem Aprendiz</p>
        </div>
        <NavPainel contagens={n} />
        <div className="hidden px-5 py-4 text-sm lg:absolute lg:bottom-0 lg:block">
          <p className="font-bold text-marinho">{u.nome}</p>
          <form action="/sair?quem=equipe" method="post">
            <button className="text-suave underline underline-offset-2 hover:text-marinho">Sair</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 px-5 py-6 lg:px-8 print:p-0">{children}</div>
    </div>
  );
}
