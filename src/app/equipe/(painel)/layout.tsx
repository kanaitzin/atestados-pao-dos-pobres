import { after } from "next/server";
import { exigirEquipe } from "@/lib/sessao";
import { Aparencia } from "@/components/Aparencia";
import { contagens } from "@/lib/consultas";
import { limparExportacoesDeVezEmQuando } from "@/lib/storage";
import { MenuLateral } from "./MenuLateral";

/** "terça-feira, 22 de dezembro", no fuso de Porto Alegre. */
const hojePorExtenso = () => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "numeric", month: "long" }).format(new Date());

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const u = await exigirEquipe(); // primeiro a sessão: sem login, nem consulta o banco
  const n = await contagens();
  after(limparExportacoesDeVezEmQuando); // depois de responder: não atrasa a tela
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[252px_minmax(0,1fr)] print:block">
      <MenuLateral contagens={n} nome={u.nome} admin={u.papel === "admin"} assina={!!u.assina_como} />
      <div className="min-w-0 px-4 py-6 sm:px-6 md:pt-3 lg:pb-8 min-[1360px]:px-8 print:p-0">
        {/* Em monitores grandes, o conteúdo fica no centro em vez de esticar até as bordas */}
        <div className="mx-auto max-w-[1440px] print:max-w-none">
          <header className="mb-3 hidden items-center justify-between gap-4 md:flex print:hidden">
            <p className="text-sm text-suave first-letter:uppercase">{hojePorExtenso()}</p>
            <Aparencia />
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
