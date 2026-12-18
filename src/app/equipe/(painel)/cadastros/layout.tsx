import { exigirEquipe } from "@/lib/sessao";
import { TituloCadastro } from "./TituloCadastro";

export default async function LayoutCadastros({ children }: { children: React.ReactNode }) {
  await exigirEquipe();
  return (
    <main>
      <TituloCadastro />
      <div className="mt-6">{children}</div>
    </main>
  );
}
