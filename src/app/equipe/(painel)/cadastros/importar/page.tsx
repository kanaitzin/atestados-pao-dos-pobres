import type { Metadata } from "next";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { Importador } from "./Importador";

export const metadata: Metadata = { title: "Importar planilha" };

export default async function Importar() {
  await exigirEquipe();
  const turmas = await query<{ nome: string }>("select nome from turmas where ativa order by nome");
  return (
    <section className="max-w-5xl">
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <h2 className="text-xl font-bold">Importar aprendizes de uma planilha</h2>
          <p className="mt-1 text-suave">
            Aceita .xlsx (Excel, Google Planilhas) e .csv. Nada é gravado até você conferir a prévia e confirmar.
            Aprendiz que já existe (mesmo CPF) é atualizado; células vazias não apagam o que já está cadastrado.
          </p>
          <Importador />
        </div>
        <aside className="rounded-2xl border border-linha bg-white p-4 text-sm">
          <p className="font-bold text-marinho">Colunas da planilha</p>
          <ul className="mt-2 space-y-1">
            <li><strong>Nome completo</strong> · obrigatória</li>
            <li><strong>CPF</strong> · obrigatória</li>
            <li><strong>Data de nascimento</strong> · obrigatória</li>
            <li><strong>Turma</strong> · obrigatória, igual ao nome cadastrado</li>
            <li>E-mail · para os avisos</li>
            <li>Telefone, Empresa, Nome social</li>
          </ul>
          <a href="/modelo-importacao-aprendizes.csv" download className="botao-secundario mt-4 min-h-10 w-full text-sm">Baixar modelo</a>
          <p className="mt-4 font-bold text-marinho">Turmas cadastradas</p>
          <ul className="mt-1 text-suave">{turmas.map((t) => <li key={t.nome}>{t.nome}</li>)}</ul>
        </aside>
      </div>
    </section>
  );
}
