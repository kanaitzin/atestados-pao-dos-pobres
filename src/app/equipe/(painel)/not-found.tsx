import Link from "next/link";

/** Endereço que não existe, dentro da área da equipe: o menu continua na lateral. */
export default function NaoEncontradaNoPainel() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center text-center">
      <h1 className="text-3xl font-extrabold">Página não encontrada</h1>
      <p className="mt-3 text-suave">O endereço pode ter sido digitado errado, ou o documento ou cadastro não existe mais.</p>
      <Link href="/equipe/triagem" className="botao-primario mt-8 w-full">Ir para a Triagem</Link>
    </main>
  );
}
