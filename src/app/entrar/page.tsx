import Link from "next/link";
import { Logo } from "@/components/Logo";
import { DEMO } from "@/lib/demo";
import { formatarData } from "@/lib/regras";
import { FormEntrar } from "./FormEntrar";

export default function Entrar() {
  return (
    <main className="mx-auto max-w-md px-6 py-8">
      <Link href="/" aria-label="Voltar para o início"><Logo largura={104} /></Link>
      <h1 className="mt-10 text-3xl font-extrabold">Quem está enviando?</h1>
      <p className="mt-2 text-suave">Use os mesmos dados do seu cadastro no programa.</p>
      <FormEntrar />
      {process.env.DEMO_MODE === "true" && (
        <aside className="mt-8 rounded-xl border border-dashed border-azul/50 bg-azul-claro/60 px-4 py-3 text-sm">
          <p className="font-bold text-marinho">Ambiente de teste com dados fictícios</p>
          <p>CPF {DEMO.aprendiz.cpf} · nascimento {formatarData(DEMO.aprendiz.nascimento)}</p>
        </aside>
      )}
    </main>
  );
}
