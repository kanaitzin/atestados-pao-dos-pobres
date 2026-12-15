import { Logo } from "@/components/Logo";
import { DEMO } from "@/lib/demo";
import { FormEquipe } from "./FormEquipe";

export default function EntrarEquipe() {
  return (
    <main className="mx-auto max-w-sm px-6 py-14">
      <Logo largura={110} />
      <h1 className="mt-10 text-3xl font-extrabold">Secretaria · Jovem Aprendiz</h1>
      <p className="mt-2 text-suave">Triagem e retirada de atestados.</p>
      <FormEquipe />
      <p className="mt-6 text-sm text-suave">Na versão final, o acesso será pela conta Google institucional.</p>
      {process.env.DEMO_MODE === "true" && (
        <aside className="mt-6 rounded-xl border border-dashed border-azul/50 bg-azul-claro/60 px-4 py-3 text-sm">
          <p className="font-bold text-marinho">Ambiente de teste com dados fictícios</p>
          <p>{DEMO.equipe.email} · senha {DEMO.equipe.senha}</p>
        </aside>
      )}
    </main>
  );
}
