import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Inicio() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pb-10 pt-8">
      <Logo largura={132} />

      <h1 className="mt-12 text-[2.6rem] font-extrabold sm:text-5xl">Mande seu atestado direto para a secretaria.</h1>
      <p className="mt-4 text-lg text-suave">
        Para aprendizes da Fundação Pão dos Pobres. Leva dois minutos e você recebe um comprovante na hora.
      </p>

      <div className="mt-6 rounded-2xl border-l-4 border-azul bg-white px-5 py-4">
        <p className="font-bold text-marinho">Prazo: até 48 horas depois da data do atestado.</p>
        <p className="text-suave">Mandou fora do prazo? Envie mesmo assim. A secretaria vai analisar.</p>
      </div>

      <ol className="mt-10 space-y-5">
        {[
          ["Entre com seu CPF e data de nascimento", "Não precisa criar senha."],
          ["Escolha o tipo e as datas", "Atestado médico, declaração, escolar e outros."],
          ["Tire uma foto ou anexe o PDF", "Dá para mandar frente e verso."],
        ].map(([titulo, texto], i) => (
          <li key={titulo} className="flex gap-4">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-marinho font-titulo text-lg font-bold text-white">
              {i + 1}
            </span>
            <div>
              <p className="font-bold text-marinho">{titulo}</p>
              <p className="text-suave">{texto}</p>
            </div>
          </li>
        ))}
      </ol>

      <Link href="/entrar" className="botao-primario mt-10 min-h-14 text-lg">
        Enviar meu atestado
      </Link>
      <Link href="/aprendiz" className="botao-secundario mt-3">
        Ver meus envios
      </Link>

      <footer className="mt-auto pt-12 text-sm text-suave">
        Seus documentos são vistos só pela secretaria do programa Jovem Aprendiz.{" "}
        <Link href="/equipe/entrar" className="underline underline-offset-2 hover:text-marinho">
          Acesso da equipe
        </Link>
      </footer>
    </main>
  );
}
