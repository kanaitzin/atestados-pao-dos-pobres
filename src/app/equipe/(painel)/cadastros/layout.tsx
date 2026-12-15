import { exigirEquipe } from "@/lib/sessao";
import { AbasCadastro } from "./AbasCadastro";

export default async function LayoutCadastros({ children }: { children: React.ReactNode }) {
  const u = await exigirEquipe();
  return (
    <main>
      <h1 className="text-3xl font-extrabold">Cadastros</h1>
      <p className="mt-1 text-suave">Quem pode enviar e como os documentos são organizados.</p>
      <AbasCadastro admin={u.papel === "admin"} />
      <div className="mt-6">{children}</div>
    </main>
  );
}
