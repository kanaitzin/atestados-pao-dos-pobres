import { after } from "next/server";
import { exigirEquipe } from "@/lib/sessao";
import { Aparencia } from "@/components/Aparencia";
import { contagens } from "@/lib/consultas";
import { limparExportacoesDeVezEmQuando } from "@/lib/storage";
import { MenuLateral } from "./MenuLateral";

export default async function LayoutPainel({ children }: { children: React.ReactNode }) {
  const u = await exigirEquipe(); // primeiro a sessão: sem login, nem consulta o banco
  const n = await contagens();
  after(limparExportacoesDeVezEmQuando); // depois de responder: não atrasa a tela
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_minmax(0,1fr)] print:block">
      <MenuLateral contagens={n} nome={u.nome} admin={u.papel === "admin"} />
      <div className="min-w-0 px-4 py-6 sm:px-6 md:pt-3 lg:pb-8 min-[1360px]:px-8 print:p-0">
        {/* Em monitores grandes, o conteúdo fica no centro em vez de esticar até as bordas */}
        <div className="mx-auto max-w-[1440px] print:max-w-none">
          <div className="mb-3 hidden justify-end md:flex print:hidden"><Aparencia /></div>
          {children}
        </div>
      </div>
    </div>
  );
}
