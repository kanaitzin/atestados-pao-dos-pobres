import Link from "next/link";

export default function NaoEncontradaDoAprendiz() {
  return (
    <main className="py-16 text-center">
      <h1 className="text-3xl font-extrabold">Página não encontrada</h1>
      <p className="mt-3 text-suave">Esse endereço não existe ou esse envio não é seu.</p>
      <Link href="/aprendiz" className="botao-primario mt-8 w-full">Ver meus envios</Link>
    </main>
  );
}
